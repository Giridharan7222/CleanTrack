import { Router } from "express";
import authRoutes from "./auth.routes";
import equipmentRoutes from "./equipment.routes";
import cleaningRecordRoutes from "./cleaningRecord.routes";
import { authenticate } from "../middleware/authenticate";

const router = Router();

// Public: signing up, signing in, signing out, and asking who you are.
router.use("/auth", authRoutes);

// Everything else requires a session. Mounting the guard here rather than on
// each route means a new endpoint is protected by default — forgetting to add
// it is not a possible mistake.
router.use(authenticate);

router.use("/equipment", equipmentRoutes);
router.use("/cleaning-records", cleaningRecordRoutes);

export default router;
