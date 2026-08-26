import { Router } from "express";
import equipmentRoutes from "./equipment.routes";
import cleaningRecordRoutes from "./cleaningRecord.routes";
import * as userController from "../controllers/user.controller";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.use("/equipment", equipmentRoutes);
router.use("/cleaning-records", cleaningRecordRoutes);

router.get("/users", asyncHandler(userController.list));
router.get("/users/me", asyncHandler(userController.me));

export default router;
