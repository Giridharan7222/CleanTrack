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
} from "sequelize-typescript";
import CleaningRecord from "./cleaningRecord";
import User from "./user";
import { AUDIT_ACTIONS, type AuditAction } from "../types/domain";
import type { AuditChanges } from "../utils/auditDiff";

export interface AuditLogAttributes {
  id: string;
  cleaningRecordId: string;
  changedBy: string;
  changedById: string | null;
  changedAt: Date;
  action: AuditAction;
  changes: AuditChanges;
}

export type AuditLogCreationAttributes = Optional<
  AuditLogAttributes,
  "id" | "changedAt" | "changedById"
>;

/**
 * Append-only. Nothing in the application updates or deletes an audit row, and
 * `timestamps: false` reflects that: there is no "when was this history edited",
 * because it never is. `changed_at` is the event time and is set on insert.
 */
@Table({
  tableName: "audit_logs",
  timestamps: false,
})
export default class AuditLog extends Model<AuditLogAttributes, AuditLogCreationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => CleaningRecord)
  @Column({ type: DataType.UUID, allowNull: false, field: "cleaning_record_id" })
  declare cleaningRecordId: string;

  /**
   * The actor's name as it stood when the change was made (as opposed to
   * CleaningRecord.cleanedBy, who performed the cleaning).
   *
   * Stored alongside `changedById` rather than joined for it: an audit entry
   * must read the same years later, so a subsequent rename or account closure
   * must not rewrite history.
   */
  @Column({ type: DataType.STRING(120), allowNull: false, field: "changed_by" })
  declare changedBy: string;

  /** The account that made the change. Null only for pre-authentication rows. */
  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true, field: "changed_by_id" })
  declare changedById: string | null;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false, field: "changed_at" })
  declare changedAt: Date;

  @Column({ type: DataType.ENUM(...AUDIT_ACTIONS), allowNull: false })
  declare action: AuditAction;

  /** Only the fields that changed: `{ field: { old, new } }`. */
  @Column({ type: DataType.JSONB, allowNull: false })
  declare changes: AuditChanges;

  @BelongsTo(() => CleaningRecord)
  declare cleaningRecord?: CleaningRecord;

  @BelongsTo(() => User)
  declare changedByUser?: User;
}
