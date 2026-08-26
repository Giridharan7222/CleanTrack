import type { Transaction, WhereOptions } from "sequelize";
import { CleaningRecord } from "../models";
import type { CleaningStatus } from "../types/domain";
import { toOffset, type PageParams } from "../utils/pagination";

/**
 * Data access for cleaning records.
 *
 * Every write takes an explicit `Transaction`. The service layer owns the
 * transaction boundary — a record write and its audit entry must commit together
 * — so there is no code path here that can quietly write outside one.
 */

export interface CleaningRecordFilters {
  equipmentId: string;
  status?: CleaningStatus;
}

export interface CleaningRecordAttributes {
  equipmentId: string;
  cleanedBy: string;
  cleanedAt: Date;
  method: string;
  notes: string | null;
  status: CleaningStatus;
}

function buildWhere({ equipmentId, status }: CleaningRecordFilters): WhereOptions {
  return status ? { equipmentId, status } : { equipmentId };
}

/**
 * One page of records for a piece of equipment, most recently cleaned first.
 *
 * Sorted by `cleaned_at`, not `created_at`: the log is a record of physical
 * events, and a cleaning entered late still belongs at the point in time it
 * happened. Sorting by insertion order would make the table's leading column
 * appear unsorted.
 *
 * `id` is the tiebreaker rather than decoration: several records can share a
 * `cleaned_at`, and without a unique tiebreaker Postgres is free to order those
 * ties differently between the query for page 1 and the query for page 2 —
 * which is exactly how a row shows up twice, or not at all, while paging.
 *
 * Matches idx_cleaning_records_equipment_cleaned (and its status variant).
 */
export async function findAllPaginated(
  filters: CleaningRecordFilters,
  page: PageParams,
): Promise<{ rows: CleaningRecord[]; count: number }> {
  return CleaningRecord.findAndCountAll({
    where: buildWhere(filters),
    order: [
      ["cleaned_at", "DESC"],
      ["id", "DESC"],
    ],
    limit: page.limit,
    offset: toOffset(page),
  });
}

export async function findById(
  id: string,
  transaction?: Transaction,
): Promise<CleaningRecord | null> {
  return CleaningRecord.findByPk(id, { transaction });
}

/**
 * Load a record for update, taking a row lock (`SELECT ... FOR UPDATE`).
 *
 * The lock is what makes the audit diff correct under concurrency: two
 * simultaneous edits would otherwise both read the same "before" state and each
 * record a diff against it, so one of them would log a change that never
 * happened. Serialising on the row means the second edit diffs against the
 * first's result.
 */
export async function findByIdForUpdate(
  id: string,
  transaction: Transaction,
): Promise<CleaningRecord | null> {
  return CleaningRecord.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
}

export async function create(
  attributes: CleaningRecordAttributes,
  transaction: Transaction,
): Promise<CleaningRecord> {
  return CleaningRecord.create(attributes, { transaction });
}

export async function update(
  record: CleaningRecord,
  attributes: Partial<CleaningRecordAttributes>,
  transaction: Transaction,
): Promise<CleaningRecord> {
  return record.update(attributes, { transaction });
}
