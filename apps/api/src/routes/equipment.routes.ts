import { Router } from "express";
import * as equipmentController from "../controllers/equipment.controller";
import * as cleaningRecordController from "../controllers/cleaningRecord.controller";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  createEquipmentSchema,
  equipmentIdSchema,
  listEquipmentSchema,
  updateEquipmentSchema,
} from "../validation/equipment.schema";
import {
  createCleaningRecordSchema,
  listCleaningRecordsSchema,
} from "../validation/cleaningRecord.schema";

const router = Router();

router.get("/", validate(listEquipmentSchema), asyncHandler(equipmentController.list));
router.post("/", validate(createEquipmentSchema), asyncHandler(equipmentController.create));
router.get("/:id", validate(equipmentIdSchema), asyncHandler(equipmentController.getById));
router.put("/:id", validate(updateEquipmentSchema), asyncHandler(equipmentController.update));
router.delete("/:id", validate(equipmentIdSchema), asyncHandler(equipmentController.remove));

/**
 * Cleaning records are nested under their equipment for reads and creation: a
 * record only has meaning in the context of one machine, and the nesting makes
 * the ownership explicit in the URL. Updating a record does not need that
 * context — its id is already unique — so PUT lives on the flat
 * /api/cleaning-records path instead of repeating the parent.
 */
router.get(
  "/:equipmentId/cleaning-records",
  validate(listCleaningRecordsSchema),
  asyncHandler(cleaningRecordController.list),
);
router.post(
  "/:equipmentId/cleaning-records",
  validate(createCleaningRecordSchema),
  asyncHandler(cleaningRecordController.create),
);

export default router;
