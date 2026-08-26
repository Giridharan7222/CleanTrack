import { Op, literal, type Transaction } from "sequelize";
import { AuditLog } from "../models";
import type { AuditAction } from "../types/domain";
import type { AuditChanges } from "../utils/auditDiff";
import { sliceCursorPage, type Cursor } from "../utils/pagination";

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

/**
 * One keyset page of history for a record, newest first.
 *
 * The cursor predicate is a **row-value comparison** — `(changed_at, id) <
 * (:ts, :id)` — rather than the more familiar
 * `changed_at < ts OR (changed_at = ts AND id < id)`.
 *
 * The two are logically identical, but Postgres treats them very differently
 * against idx_audit_logs_record_changed (cleaning_record_id, changed_at DESC,
 * id DESC):
 *
 *   row-value → Index Cond: (cleaning_record_id = … AND ROW(changed_at, id) < ROW(…))
 *   OR form   → Index Cond: (cleaning_record_id = …)
 *               Filter:     (changed_at < … OR (changed_at = … AND id < …))
 *
 * With the OR form the cursor is only a filter, so the database walks the
 * record's entries from the newest and discards them until it passes the
 * cursor — which is the offset problem in a different costume, and the whole
 * reason for using keyset here. The row-value form seeks straight to the
 * position. (Confirmed with EXPLAIN; see NOTES.md.)
 *
 * Sequelize has no operator for row-value comparison, so this is a `literal`.
 * The values go through `replacements`, which escapes and substitutes them
 * rather than concatenating the caller's input — so a cursor cannot inject SQL.
 * (Note this is Sequelize's client-side escaping, not a server-side bind
 * parameter; the emitted statement contains the literal quoted values.)
 *
 * The id half is load-bearing: several entries can share a `changed_at`, and
 * without a unique tiebreaker those rows order arbitrarily between requests,
 * so paging repeats one or skips one.
 *
 * `limit + 1` rows are fetched so "is there more?" is answered by whether the
 * extra row came back, rather than by a second COUNT.
 */
export async function findByRecordKeyset(
  cleaningRecordId: string,
  cursor: Cursor | null,
  limit: number,
): Promise<{ data: AuditLog[]; hasMore: boolean; nextCursor: string | null }> {
  const rows = await AuditLog.findAll({
    where: {
      cleaningRecordId,
      ...(cursor && {
        [Op.and]: literal("(changed_at, id) < (:cursorTs, :cursorId)"),
      }),
    },
    ...(cursor && {
      replacements: { cursorTs: new Date(cursor.ts).toISOString(), cursorId: cursor.id },
    }),
    order: [
      ["changed_at", "DESC"],
      ["id", "DESC"],
    ],
    limit: limit + 1,
  });

  return sliceCursorPage(rows, limit, (row) => row.changedAt);
}

export async function countByRecord(cleaningRecordId: string): Promise<number> {
  return AuditLog.count({ where: { cleaningRecordId } });
}
