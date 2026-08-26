import type { Transaction } from "sequelize";
import { AuditLog } from "../models";
import type { AuditAction } from "../types/domain";
import type { AuditChanges } from "../utils/auditDiff";
import { toOffset, type PageParams } from "../utils/pagination";

/**
 * Data access for the audit trail.
 *
 * Note what this module does not export: no update, no delete. Audit rows are
 * append-only, and the absence of those functions is the enforcement — there is
 * no code path to call. The database backs it up with ON DELETE RESTRICT.
 */

export interface AuditLogAttributes {
  cleaningRecordId: string;
  /** The actor's name, snapshotted at the time of the change. */
  changedBy: string;
  /** The acting account, for durable traceability. */
  changedById: string;
  action: AuditAction;
  changes: AuditChanges;
}

/**
 * Append one audit entry. The transaction is required, not optional: an audit
 * row that commits independently of the change it describes is worse than no
 * audit row, because it looks authoritative.
 */
export async function create(
  attributes: AuditLogAttributes,
  transaction: Transaction,
): Promise<AuditLog> {
  return AuditLog.create(attributes, { transaction });
}

/** History for one record, newest first. */
export async function findByRecordPaginated(
  cleaningRecordId: string,
  page: PageParams,
): Promise<{ rows: AuditLog[]; count: number }> {
  return AuditLog.findAndCountAll({
    where: { cleaningRecordId },
    order: [
      ["changed_at", "DESC"],
      ["id", "DESC"],
    ],
    limit: page.limit,
    offset: toOffset(page),
  });
}

export async function countByRecord(cleaningRecordId: string): Promise<number> {
  return AuditLog.count({ where: { cleaningRecordId } });
}
