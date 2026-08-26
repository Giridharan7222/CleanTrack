import type { Request, Response } from "express";
import * as authService from "../services/auth.service";
import { clearSessionCookie, setSessionCookie } from "../middleware/authenticate";
import { sendCreated, sendOk } from "../utils/sendResponse";

export async function signup(req: Request, res: Response): Promise<void> {
  const { user, token } = await authService.signup(req.body);

  // Signing up signs you in — requiring a separate login immediately afterwards
  // is friction with no security benefit.
  setSessionCookie(res, token);
  sendCreated(res, user);
}

export async function login(req: Request, res: Response): Promise<void> {
  const { user, token } = await authService.login(req.body);

  setSessionCookie(res, token);
  sendOk(res, user);
}

export async function logout(_req: Request, res: Response): Promise<void> {
  clearSessionCookie(res);
  sendOk(res, { signedOut: true });
}

/**
 * Who the caller is, or null.
 *
 * The front-end calls this on load to decide between the app and the sign-in
 * page, so "nobody" is a normal answer rather than a 401.
 */
export async function me(req: Request, res: Response): Promise<void> {
  sendOk(res, req.currentUser ?? null);
}
