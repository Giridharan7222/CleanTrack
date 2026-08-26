import { Op, literal, type Transaction, type WhereOptions } from "sequelize";
import { Equipment, CleaningRecord } from "../models";
import type { EquipmentStatus } from "../types/domain";
import { toOffset, type PageParams } from "../utils/pagination";

/**
 * Data access for equipment. Knows about Sequelize; knows nothing about HTTP or
 * business rules.
 */

export interface EquipmentFilters {
  status?: EquipmentStatus;
  search?: string;
}

export interface EquipmentAttributes {
  name: string;
  code: string;
  status: EquipmentStatus;
}

function buildWhere({ status, search }: EquipmentFilters): WhereOptions {
  const where: WhereOptions = {};

  if (status) {
    Object.assign(where, { status });
  }

  if (search) {
    // iLike is Postgres' case-insensitive LIKE. Operators are parameterised by
    // Sequelize, so the user-supplied term is never concatenated into SQL.
    Object.assign(where, {
      [Op.or]: [{ name: { [Op.iLike]: `%${search}%` } }, { code: { [Op.iLike]: `%${search}%` } }],
    });
  }

  return where;
}

/**
 * One page of equipment, each row carrying its cleaning-record count.
 *
 * The count is a correlated subquery rather than a JOIN + GROUP BY: with the
 * LIMIT applied to the outer query, Postgres runs it only for the rows on this
 * page. It is also the reason this list does not N+1 — one statement returns
 * everything the table needs.
 */
export async function findAllPaginated(
  filters: EquipmentFilters,
  page: PageParams,
): Promise<{ rows: Equipment[]; count: number }> {
  return Equipment.findAndCountAll({
    where: buildWhere(filters),
    attributes: {
      include: [
        [
          literal(
            `(SELECT COUNT(*) FROM cleaning_records WHERE cleaning_records.equipment_id = "Equipment"."id")::int`,
          ),
          "cleaningRecordCount",
        ],
      ],
    },
    order: [
      ["name", "ASC"],
      ["id", "ASC"],
    ],
    limit: page.limit,
    offset: toOffset(page),
  });
}

export async function findById(id: string, transaction?: Transaction): Promise<Equipment | null> {
  return Equipment.findByPk(id, { transaction });
}

export async function create(attributes: EquipmentAttributes): Promise<Equipment> {
  return Equipment.create({ ...attributes });
}

export async function update(
  equipment: Equipment,
  attributes: Partial<EquipmentAttributes>,
): Promise<Equipment> {
  return equipment.update(attributes);
}

export async function destroy(equipment: Equipment): Promise<void> {
  await equipment.destroy();
}

/** How many cleaning records reference this equipment. Drives the delete rule. */
export async function countCleaningRecords(equipmentId: string): Promise<number> {
  return CleaningRecord.count({ where: { equipmentId } });
}
