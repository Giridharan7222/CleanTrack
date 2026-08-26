/**
 * Human-readable labels for internal identifiers.
 *
 * The audit trail stores raw field names and enum values, because that is what
 * a machine-verifiable record should contain. What a person reads should not be
 * `cleanedBy` and `PENDING` — so every value the audit panel renders passes
 * through here first.
 */

import type { AuditAction, CleaningStatus, EquipmentStatus } from "@/types/api";

const FIELD_LABELS: Record<string, string> = {
  cleanedBy: "Cleaned by",
  cleanedAt: "Cleaned at",
  method: "Method",
  notes: "Notes",
  status: "Status",
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  ACTIVE: "Active",
  RETIRED: "Retired",
};

const ACTION_LABELS: Record<AuditAction, string> = {
  CREATED: "Created",
  UPDATED: "Updated",
};

/** `cleanedBy` → "Cleaned by". Falls back to the raw key if a field is added. */
export function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

export function statusLabel(status: CleaningStatus | EquipmentStatus | string): string {
  return STATUS_LABELS[status] ?? status;
}

export function actionLabel(action: AuditAction): string {
  return ACTION_LABELS[action] ?? action;
}

/**
 * The order fields are presented in, mirroring the API's AUDITED_FIELDS.
 *
 * This is needed because Postgres JSONB does not preserve key insertion order —
 * it stores keys sorted by length, then alphabetically. So a change set written
 * as cleanedBy → cleanedAt → method → notes → status comes back as
 * notes → method → status → cleanedAt → cleanedBy, which reads as arbitrary.
 * Sorting on the way out restores an order a person would expect.
 */
const FIELD_ORDER = ["cleanedBy", "cleanedAt", "method", "notes", "status"];

/** Sort a change set's entries into the canonical field order. */
export function orderChangeEntries<T>(changes: Record<string, T>): Array<[string, T]> {
  return Object.entries(changes).sort(([a], [b]) => {
    const indexA = FIELD_ORDER.indexOf(a);
    const indexB = FIELD_ORDER.indexOf(b);
    // Unknown fields (added later, not yet listed here) sort to the end rather
    // than silently jumping to the front.
    return (
      (indexA === -1 ? Number.MAX_SAFE_INTEGER : indexA) -
      (indexB === -1 ? Number.MAX_SAFE_INTEGER : indexB)
    );
  });
}

/** Fields whose stored value is an enum and should be humanised when displayed. */
const ENUM_FIELDS = new Set(["status"]);

/** Fields holding a timestamp, which need date formatting rather than raw ISO. */
const DATE_FIELDS = new Set(["cleanedAt"]);

export function isEnumField(field: string): boolean {
  return ENUM_FIELDS.has(field);
}

export function isDateField(field: string): boolean {
  return DATE_FIELDS.has(field);
}

/** Role codes as a person reads them. Mirrors the API's USER_ROLE_LABELS. */
export const USER_ROLE_LABELS: Record<string, string> = {
  OPERATOR: "Cleaning Operator",
  QA: "QA Verifier",
  SUPERVISOR: "Production Supervisor",
};
