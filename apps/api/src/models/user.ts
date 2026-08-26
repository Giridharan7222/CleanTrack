import type { Optional } from "sequelize";
import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  HasMany,
  DefaultScope,
  Scopes,
} from "sequelize-typescript";
import AuditLog from "./auditLog";
import { USER_ROLES, type UserRole } from "../types/domain";

export interface UserAttributes {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export type UserCreationAttributes = Optional<
  UserAttributes,
  "id" | "role" | "createdAt" | "updatedAt"
>;

/**
 * The default scope omits `password_hash`.
 *
 * Every ordinary read of a user therefore cannot leak the digest, even if a
 * caller forgets to pick columns or spreads the record into a response. The one
 * place that genuinely needs it — verifying a login — opts in explicitly with
 * `User.scope("withPassword")`, which makes that access visible at the call site.
 */
@DefaultScope(() => ({ attributes: { exclude: ["password_hash"] } }))
@Scopes(() => ({ withPassword: {} }))
@Table({
  tableName: "users",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at",
})
export default class User extends Model<UserAttributes, UserCreationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare name: string;

  @Column({ type: DataType.STRING(160), allowNull: false, unique: true })
  declare email: string;

  @Column({ type: DataType.STRING(100), allowNull: false, field: "password_hash" })
  declare passwordHash: string;

  @Default("OPERATOR")
  @Column({ type: DataType.ENUM(...USER_ROLES), allowNull: false })
  declare role: UserRole;

  @Column({ type: DataType.DATE, field: "created_at" })
  declare createdAt: Date;

  @Column({ type: DataType.DATE, field: "updated_at" })
  declare updatedAt: Date;

  @HasMany(() => AuditLog)
  declare auditLogs?: AuditLog[];
}
