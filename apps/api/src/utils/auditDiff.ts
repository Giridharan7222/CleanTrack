/**
 * The audit diff engine.
 *
 * One pure function computes the field-level `old → new` change set that gets
 * persisted to `audit_logs.changes`. It is deliberately free of any Sequelize,
 * Express or database import: given the same inputs it always produces the same
 * output, which is what makes the behaviour the assignment cares about
 * exhaustively unit-testable without infrastructure.
 *
 * Every write path (create and update) goes through here. There is no second
 * place in the codebase that decides what "changed" means.
 */

import type { CleaningStatus } from "../types/domain";

/**
 * The fields whose history we track, as an explicit allowlist.
 *
 * An allowlist rather than an ignore-list: the audited set is small and fixed,
 * so enumerating it means `id`, `equipmentId`, `createdAt`, `updatedAt` — and
 * anything a future caller accidentally spreads into an update payload — can
 * never leak into the audit trail.
 *
 * Iterating a constant also makes the function's output order deterministic,
 * which keeps it easy to assert on in tests. Note that the stored order is not
 * this one: JSONB normalises keys by length then alphabetically, so the web app
 * re-sorts into this order when rendering (see web/src/lib/labels.ts).
 */
export const AUDITED_FIELDS = ["cleanedBy", "cleanedAt", "method", "notes", "status"] as const;

export type AuditedField = (typeof AUDITED_FIELDS)[number];

/** A single field's transition. `null` means "absent" on that side. */
export interface FieldChange {
  old: string | null;
  new: string | null;
}

/** Only the fields that changed. An empty object means nothing changed. */
export type AuditChanges = Partial<Record<AuditedField, FieldChange>>;

/**
 * The auditable slice of a cleaning record.
 *
 * `cleanedAt` is `Date | string` because it arrives as a `Date` from Sequelize
 * and as an ISO string from a request body; normalisation below makes those two
 * representations compare equal instead of producing a phantom change.
 */
export interface AuditSnapshot {
  cleanedBy: string;
  cleanedAt: Date | string;
  method: string;
  notes: string | null;
  status: CleaningStatus;
}

/** What an update may carry. `undefined` = not submitted; `null` = cleared. */
export type AuditPatch = Partial<{
  cleanedBy: string;
  cleanedAt: Date | string;
  method: string;
  notes: string | null;
  status: CleaningStatus;
}>;

/**
 * Reduce a value to the canonical string we store and compare.
 *
 * Storing strings (rather than mixed JSON types) keeps `changes` uniform for the
 * UI, which renders every field the same way. Dates go to ISO so a `Date` and
 * its own serialised form are equal.
 */
function normalize(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return String(value);
}

/**
 * Compute the changed fields between a stored record and an incoming patch.
 *
 * Semantics that matter, each covered by a test:
 *
 *   - A field **absent** from `after` (`undefined`) was not submitted and is not
 *     a change. A field explicitly set to `null` *was* submitted and is a change
 *     — this is the difference between "I didn't touch the notes" and "I cleared
 *     the notes", and conflating them would either lose real edits or invent
 *     fake ones.
 *   - Unchanged fields are omitted entirely.
 *   - Values are normalised before comparison, so re-submitting the same
 *     timestamp in a different representation records nothing.
 *
 * @returns Only the changed fields. `{}` means the update is a no-op — callers
 *          use that to skip writing an audit entry at all.
 */
export function calculateAuditDiff(before: AuditSnapshot, after: AuditPatch): AuditChanges {
  const changes: AuditChanges = {};

  for (const field of AUDITED_FIELDS) {
    // Not submitted → not a change. Note this checks the raw value, before
    // normalisation, precisely because normalisation collapses undefined and null.
    if (after[field] === undefined) continue;

    const oldValue = normalize(before[field]);
    const newValue = normalize(after[field]);

    if (oldValue === newValue) continue;

    changes[field] = { old: oldValue, new: newValue };
  }

  return changes;
}

/**
 * Build the change set for a newly created record: every tracked field, with
 * `old: null`.
 *
 * A creation is modelled as "nothing → these values" rather than as a separate
 * shape, so the UI renders CREATED and UPDATED events with exactly the same
 * component and a reader sees one consistent history.
 */
export function buildCreationChanges(record: AuditSnapshot): AuditChanges {
  const changes: AuditChanges = {};

  for (const field of AUDITED_FIELDS) {
    changes[field] = { old: null, new: normalize(record[field]) };
  }

  return changes;
}

/** True when a diff contains no field transitions. */
export function hasChanges(changes: AuditChanges): boolean {
  return Object.keys(changes).length > 0;
}
