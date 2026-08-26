/**
 * Domain enums, declared once and shared by the models, the Zod schemas and the
 * API responses. The string values match the Postgres enum types created in
 * db/migrations/schema/.
 *
 * Each is a `readonly` tuple first, with the union type derived from it. That
 * order matters: `z.enum(CLEANING_STATUSES)` then infers the literal union
 * rather than widening to `string`, so an invalid status is a compile error in
 * addition to a 422 at runtime.
 */

export const EQUIPMENT_STATUSES = ["ACTIVE", "RETIRED"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const CLEANING_STATUSES = ["PENDING", "VERIFIED"] as const;
export type CleaningStatus = (typeof CLEANING_STATUSES)[number];

export const AUDIT_ACTIONS = ["CREATED", "UPDATED"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const USER_ROLES = ["OPERATOR", "QA", "SUPERVISOR"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** How a role is written when shown to a person. */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  OPERATOR: "Cleaning Operator",
  QA: "QA Verifier",
  SUPERVISOR: "Production Supervisor",
};
