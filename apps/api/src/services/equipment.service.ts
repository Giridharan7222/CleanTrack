import * as equipmentRepository from "../repositories/equipment.repository";
import type { EquipmentFilters } from "../repositories/equipment.repository";
import type { Equipment } from "../models";
import type { EquipmentAttributes } from "../models/equipment";
import type { EquipmentStatus } from "../types/domain";
import { ConflictError, NotFoundError } from "../utils/errors";
import { buildPaginationMeta, type PageParams } from "../utils/pagination";
import type { PaginationMeta } from "../types/api";
import type { CreateEquipmentBody, UpdateEquipmentBody } from "../validation/equipment.schema";

export interface EquipmentView {
  id: string;
  name: string;
  code: string;
  status: EquipmentStatus;
  cleaningRecordCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Shape a model instance for the API.
 *
 * Explicit rather than returning the model: it keeps internal fields out of
 * responses by construction, and means a column rename cannot silently change
 * the public contract.
 */
export function toView(equipment: Equipment): EquipmentView {
  // The list query selects an extra computed column (see the repository's
  // correlated subquery) that is not part of the table, so it lands in
  // dataValues rather than on the model's declared attributes. Single-record
  // reads don't select it, hence the optional field.
  const raw = equipment.get({ plain: true }) as EquipmentAttributes & {
    cleaningRecordCount?: number | string;
  };
  const count = raw.cleaningRecordCount;

  return {
    id: equipment.id,
    name: equipment.name,
    code: equipment.code,
    status: equipment.status,
    ...(count !== undefined && { cleaningRecordCount: Number(count) }),
    createdAt: equipment.createdAt,
    updatedAt: equipment.updatedAt,
  };
}

export async function list(
  filters: EquipmentFilters,
  page: PageParams,
): Promise<{ data: EquipmentView[]; pagination: PaginationMeta }> {
  const { rows, count } = await equipmentRepository.findAllPaginated(filters, page);

  return {
    data: rows.map(toView),
    pagination: buildPaginationMeta(page, count),
  };
}

/** Load or throw. Used wherever an absent equipment must become a 404. */
export async function getOrThrow(id: string): Promise<Equipment> {
  const equipment = await equipmentRepository.findById(id);
  if (!equipment) {
    throw new NotFoundError("Equipment");
  }
  return equipment;
}

export async function getById(id: string): Promise<EquipmentView> {
  return toView(await getOrThrow(id));
}

export async function create(body: CreateEquipmentBody): Promise<EquipmentView> {
  // The unique index on equipment.code is the real guard; a pre-check here would
  // still race. The 409 comes from translating the constraint violation in the
  // error middleware, which is correct under concurrency rather than merely
  // usually correct.
  const equipment = await equipmentRepository.create(body);
  return toView(equipment);
}

export async function update(id: string, body: UpdateEquipmentBody): Promise<EquipmentView> {
  const equipment = await getOrThrow(id);
  return toView(await equipmentRepository.update(equipment, body));
}

/**
 * Delete equipment — but only when nothing depends on it.
 *
 * Equipment that has been cleaned carries a regulatory history, and deleting it
 * would either orphan or destroy that history. So deletion is reserved for
 * genuine mistakes (an entry created and never used); anything with records must
 * be RETIRED instead, which keeps the row and its audit chain intact while
 * removing it from day-to-day use.
 *
 * The database enforces the same thing via ON DELETE RESTRICT; this check exists
 * so the caller gets an explanation rather than a constraint violation.
 */
export async function remove(id: string): Promise<void> {
  const equipment = await getOrThrow(id);
  const recordCount = await equipmentRepository.countCleaningRecords(id);

  if (recordCount > 0) {
    throw new ConflictError(
      `This equipment has ${recordCount} cleaning record${recordCount === 1 ? "" : "s"} and cannot be deleted. Set its status to RETIRED instead to preserve the audit history.`,
    );
  }

  await equipmentRepository.destroy(equipment);
}
