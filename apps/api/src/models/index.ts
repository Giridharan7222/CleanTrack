import Equipment from "./equipment";
import CleaningRecord from "./cleaningRecord";
import AuditLog from "./auditLog";

export { Equipment, CleaningRecord, AuditLog };

/** Registered with Sequelize in config/database.ts. */
export default [Equipment, CleaningRecord, AuditLog];
