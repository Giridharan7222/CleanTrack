import { Router } from "express";
import * as authController from "../controllers/auth.controller";
import { validate } from "../middleware/validate";
import { optionalAuthenticate } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";
import { loginSchema, signupSchema } from "../validation/auth.schema";

const router = Router();

router.post("/signup", validate(signupSchema), asyncHandler(authController.signup));
router.post("/login", validate(loginSchema), asyncHandler(authController.login));

// Signing out is safe to call without a session — clearing a cookie that is
// already absent is a no-op, and 401-ing here would strand a user whose session
// expired in a tab they then tried to sign out of.
router.post("/logout", asyncHandler(authController.logout));

router.get("/me", optionalAuthenticate, asyncHandler(authController.me));

export default router;
