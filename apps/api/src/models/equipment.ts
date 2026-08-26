import type { Optional } from "sequelize";
import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  HasMany,
} from "sequelize-typescript";
import CleaningRecord from "./cleaningRecord";
import { EQUIPMENT_STATUSES, type EquipmentStatus } from "../types/domain";

export interface EquipmentAttributes {
  id: string;
  name: string;
  code: string;
  status: EquipmentStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** Columns with database defaults are optional when creating. */
export type EquipmentCreationAttributes = Optional<
  EquipmentAttributes,
  "id" | "status" | "createdAt" | "updatedAt"
>;

@Table({
  tableName: "equipment",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at",
})
export default class Equipment extends Model<EquipmentAttributes, EquipmentCreationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare name: string;

  @Column({ type: DataType.STRING(40), allowNull: false, unique: true })
  declare code: string;

  @Default("ACTIVE")
  @Column({ type: DataType.ENUM(...EQUIPMENT_STATUSES), allowNull: false })
  declare status: EquipmentStatus;

  @Column({ type: DataType.DATE, field: "created_at" })
  declare createdAt: Date;

  @Column({ type: DataType.DATE, field: "updated_at" })
  declare updatedAt: Date;

  @HasMany(() => CleaningRecord)
  declare cleaningRecords?: CleaningRecord[];
}
