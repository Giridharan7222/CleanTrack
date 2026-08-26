/**
 * The API contract, mirroring apps/api/src/types.
 *
 * Hand-written rather than generated: the surface is small, and a shared package
 * or codegen step would be more machinery than three interfaces justify. The
 * integration tests are what actually keep the two ends honest.
 */

export type EquipmentStatus = "ACTIVE" | "RETIRED";
export type CleaningStatus = "PENDING" | "VERIFIED";
export type AuditAction = "CREATED" | "UPDATED";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: PaginationMeta;
}

/**
 * Keyset pagination metadata, used by the audit history.
 *
 * No `total` — that is what keyset trades away, and `hasMore` answers the only
 * question a "load more" control asks.
 */
export interface CursorMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface CursorPage<T> {
  data: T[];
  cursor: CursorMeta;
}

export interface Equipment {
  id: string;
  name: string;
  code: string;
  status: EquipmentStatus;
  /** Present on list responses only. */
  cleaningRecordCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CleaningRecord {
  id: string;
  equipmentId: string;
  cleanedBy: string;
  cleanedAt: string;
  method: string;
  notes: string | null;
  status: CleaningStatus;
  createdAt: string;
  updatedAt: string;
}

/** A single field's transition. `null` means the field was empty on that side. */
export interface FieldChange {
  old: string | null;
  new: string | null;
}

export interface AuditEntry {
  id: string;
  cleaningRecordId: string;
  /** The actor's name as it stood when the change was made. */
  changedBy: string;
  /** The acting account. Null only for rows predating authentication. */
  changedById: string | null;
  changedAt: string;
  action: AuditAction;
  /** Only the fields that changed. */
  changes: Record<string, FieldChange>;
}

export type UserRole = "OPERATOR" | "QA" | "SUPERVISOR";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
