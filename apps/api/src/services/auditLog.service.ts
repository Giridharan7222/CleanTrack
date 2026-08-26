import type { AuditLog } from "../models";
import * as auditLogRepository from "../repositories/auditLog.repository";
import * as cleaningRecordService from "./cleaningRecord.service";
import { buildPaginationMeta, type PageParams } from "../utils/pagination";
import type { PaginationMeta } from "../types/api";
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
 * Paginated like every other list — a record edited over months of production
 * runs accumulates history without bound, and the panel that renders it should
 * not have to load all of it to show the most recent change.
 */
export async function listForRecord(
  cleaningRecordId: string,
  page: PageParams,
): Promise<{ data: AuditLogView[]; pagination: PaginationMeta }> {
  // Distinguishes "no history" from "no such record" — the former is impossible
  // for a record that exists, since creation always writes an entry.
  await cleaningRecordService.getOrThrow(cleaningRecordId);

  const { rows, count } = await auditLogRepository.findByRecordPaginated(cleaningRecordId, page);

  return {
    data: rows.map(toView),
    pagination: buildPaginationMeta(page, count),
  };
}
