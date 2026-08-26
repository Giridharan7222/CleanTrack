import { Router } from "express";
import * as cleaningRecordController from "../controllers/cleaningRecord.controller";
import * as auditLogController from "../controllers/auditLog.controller";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  auditHistorySchema,
  cleaningRecordIdSchema,
  updateCleaningRecordSchema,
} from "../validation/cleaningRecord.schema";

const router = Router();

router.get(
  "/:id",
  validate(cleaningRecordIdSchema),
  asyncHandler(cleaningRecordController.getById),
);
router.put(
  "/:id",
  validate(updateCleaningRecordSchema),
  asyncHandler(cleaningRecordController.update),
);
router.get(
  "/:id/audit",
  validate(auditHistorySchema),
  asyncHandler(auditLogController.listForRecord),
);

export default router;
