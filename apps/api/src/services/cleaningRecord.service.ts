import database from "../config/database";
import type { AuthUser } from "./auth.service";
import type { CleaningRecord } from "../models";
import * as cleaningRecordRepository from "../repositories/cleaningRecord.repository";
import * as auditLogRepository from "../repositories/auditLog.repository";
import * as equipmentService from "./equipment.service";
import {
  buildCreationChanges,
  calculateAuditDiff,
  hasChanges,
  type AuditPatch,
  type AuditSnapshot,
} from "../utils/auditDiff";
import { NotFoundError } from "../utils/errors";
import { buildPaginationMeta, type PageParams } from "../utils/pagination";
import type { PaginationMeta } from "../types/api";
import type { CleaningStatus } from "../types/domain";
import type {
  CreateCleaningRecordBody,
  UpdateCleaningRecordBody,
} from "../validation/cleaningRecord.schema";

export interface CleaningRecordView {
  id: string;
  equipmentId: string;
  cleanedBy: string;
  cleanedAt: Date;
  method: string;
  notes: string | null;
  status: CleaningStatus;
  createdAt: Date;
  updatedAt: Date;
}

export function toView(record: CleaningRecord): CleaningRecordView {
  return {
    id: record.id,
    equipmentId: record.equipmentId,
    cleanedBy: record.cleanedBy,
    cleanedAt: record.cleanedAt,
    method: record.method,
    notes: record.notes,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/** The auditable slice of a record, as the diff engine expects it. */
function toSnapshot(record: CleaningRecord): AuditSnapshot {
  return {
    cleanedBy: record.cleanedBy,
    cleanedAt: record.cleanedAt,
    method: record.method,
    notes: record.notes,
    status: record.status,
  };
}

export async function list(
  equipmentId: string,
  filters: { status?: CleaningStatus },
  page: PageParams,
): Promise<{ data: CleaningRecordView[]; pagination: PaginationMeta }> {
  // 404 on an unknown equipment rather than an empty page: "this machine has no
  // records" and "this machine does not exist" are different answers, and a
  // client that mistyped an id deserves the second one.
  await equipmentService.getOrThrow(equipmentId);

  const { rows, count } = await cleaningRecordRepository.findAllPaginated(
    { equipmentId, ...filters },
    page,
  );

  return {
    data: rows.map(toView),
    pagination: buildPaginationMeta(page, count),
  };
}

export async function getOrThrow(id: string): Promise<CleaningRecord> {
  const record = await cleaningRecordRepository.findById(id);
  if (!record) {
    throw new NotFoundError("Cleaning record");
  }
  return record;
}

export async function getById(id: string): Promise<CleaningRecordView> {
  return toView(await getOrThrow(id));
}

/**
 * Create a cleaning record together with its CREATED audit entry.
 *
 * Both writes happen inside one transaction. There is no ordering of these two
 * statements that makes a partial failure acceptable — a record with no history,
 * or history for a record that does not exist, are both corrupt states for an
 * audited system — so the only safe answer is that they commit together or not
 * at all.
 */
export async function create(
  equipmentId: string,
  body: CreateCleaningRecordBody,
  actor: AuthUser,
): Promise<CleaningRecordView> {
  await equipmentService.getOrThrow(equipmentId);

  return database.transaction(async (transaction) => {
    const record = await cleaningRecordRepository.create(
      {
        equipmentId,
        cleanedBy: body.cleanedBy,
        cleanedAt: body.cleanedAt,
        method: body.method,
        notes: body.notes,
        status: body.status,
      },
      transaction,
    );

    await auditLogRepository.create(
      {
        cleaningRecordId: record.id,
        changedBy: actor.name,
        changedById: actor.id,
        action: "CREATED",
        // A creation is recorded as null → value for every tracked field, so the
        // UI can render the first event with the same component as every later one.
        changes: buildCreationChanges(toSnapshot(record)),
      },
      transaction,
    );

    return toView(record);
  });
}

/**
 * Update a cleaning record, recording only what actually changed.
 *
 * The sequence inside the transaction:
 *   1. Load the current row and lock it, so a concurrent edit cannot diff
 *      against the same stale "before".
 *   2. Diff the incoming patch against it.
 *   3. If nothing changed, stop — write neither the record nor an audit entry.
 *   4. Otherwise write both, and commit together.
 *
 * Step 3 is the interesting one. Saving a form without editing anything is a
 * common user action, and recording it would fill the trail with entries that
 * claim a change occurred while listing no fields — which is worse than useless
 * to an auditor, because it implies activity that never happened. So a no-op
 * update is a successful request that changes nothing, including `updated_at`.
 */
export async function update(
  id: string,
  body: UpdateCleaningRecordBody,
  actor: AuthUser,
): Promise<CleaningRecordView> {
  return database.transaction(async (transaction) => {
    const record = await cleaningRecordRepository.findByIdForUpdate(id, transaction);
    if (!record) {
      throw new NotFoundError("Cleaning record");
    }

    const changes = calculateAuditDiff(toSnapshot(record), body as AuditPatch);

    if (!hasChanges(changes)) {
      return toView(record);
    }

    const updated = await cleaningRecordRepository.update(record, body, transaction);

    await auditLogRepository.create(
      {
        cleaningRecordId: updated.id,
        changedBy: actor.name,
        changedById: actor.id,
        action: "UPDATED",
        changes,
      },
      transaction,
    );

    return toView(updated);
  });
}
