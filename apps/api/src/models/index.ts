import User from "./user";
import Equipment from "./equipment";
import CleaningRecord from "./cleaningRecord";
import AuditLog from "./auditLog";

export { User, Equipment, CleaningRecord, AuditLog };

/** Registered with Sequelize in config/database.ts. */
export default [User, Equipment, CleaningRecord, AuditLog];
