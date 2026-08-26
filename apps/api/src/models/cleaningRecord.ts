import type { Optional } from "sequelize";
import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
} from "sequelize-typescript";
import Equipment from "./equipment";
import AuditLog from "./auditLog";
import { CLEANING_STATUSES, type CleaningStatus } from "../types/domain";

export interface CleaningRecordAttributes {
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

export type CleaningRecordCreationAttributes = Optional<
  CleaningRecordAttributes,
  "id" | "status" | "notes" | "createdAt" | "updatedAt"
>;

@Table({
  tableName: "cleaning_records",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at",
})
export default class CleaningRecord extends Model<
  CleaningRecordAttributes,
  CleaningRecordCreationAttributes
> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => Equipment)
  @Column({ type: DataType.UUID, allowNull: false, field: "equipment_id" })
  declare equipmentId: string;

  /** The operator who performed the cleaning — not necessarily who logged it. */
  @Column({ type: DataType.STRING(120), allowNull: false, field: "cleaned_by" })
  declare cleanedBy: string;

  @Column({ type: DataType.DATE, allowNull: false, field: "cleaned_at" })
  declare cleanedAt: Date;

  @Column({ type: DataType.STRING(80), allowNull: false })
  declare method: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  declare notes: string | null;

  @Default("PENDING")
  @Column({ type: DataType.ENUM(...CLEANING_STATUSES), allowNull: false })
  declare status: CleaningStatus;

  @Column({ type: DataType.DATE, field: "created_at" })
  declare createdAt: Date;

  @Column({ type: DataType.DATE, field: "updated_at" })
  declare updatedAt: Date;

  @BelongsTo(() => Equipment)
  declare equipment?: Equipment;

  @HasMany(() => AuditLog)
  declare auditLogs?: AuditLog[];
}
