import type { AuditLog } from "../models";
import * as auditLogRepository from "../repositories/auditLog.repository";
import * as cleaningRecordService from "./cleaningRecord.service";
import { decodeCursor } from "../utils/pagination";
import type { CursorMeta } from "../types/api";
import type { AuditAction } from "../types/domain";
import type { AuditChanges } from "../utils/auditDiff";

export interface AuditLogView {
  id: string;
  cleaningRecordId: string;
  changedBy: string;
  changedById: string | null;
  changedAt: Date;
  action: AuditAction;
  changes: AuditChanges;
}

export function toView(log: AuditLog): AuditLogView {
  return {
    id: log.id,
    cleaningRecordId: log.cleaningRecordId,
    changedBy: log.changedBy,
    changedById: log.changedById,
    changedAt: log.changedAt,
    action: log.action,
    changes: log.changes,
  };
}

/**
 * Audit history for one cleaning record, newest first.
 *
 * Keyset-paginated rather than offset. An audit trail is append-only and read
 * newest-first by scrolling, so it never needs "page 4 of 12" — which is the
 * only thing offset gives you and keyset does not. In exchange, fetching the
 * hundredth page costs the same as the first: the database seeks straight to
 * the cursor instead of counting past everything before it.
 *
 * The record is looked up first so an unknown id is a 404 rather than an empty
 * page — "no history" is impossible for a record that exists, since creation
 * always writes an entry.
 */
export async function listForRecord(
  cleaningRecordId: string,
  query: { cursor?: string; limit: number },
): Promise<{ data: AuditLogView[]; cursor: CursorMeta }> {
  await cleaningRecordService.getOrThrow(cleaningRecordId);

  const { data, hasMore, nextCursor } = await auditLogRepository.findByRecordKeyset(
    cleaningRecordId,
    decodeCursor(query.cursor),
    query.limit,
  );

  return {
    data: data.map(toView),
    cursor: { limit: query.limit, hasMore, nextCursor },
  };
}
