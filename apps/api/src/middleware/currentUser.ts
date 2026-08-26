import type { NextFunction, Request, Response } from "express";
import { DEFAULT_USER, findUserById } from "../config/users";

/**
 * Resolve the acting user for this request.
 *
 * This is the single place the "who" in the audit trail comes from. It reads an
 * `x-user-id` header and looks it up in the fixed roster in config/users.ts —
 * a deliberate stand-in for authentication (see NOTES.md).
 *
 * An unknown or missing id falls back to the default user rather than
 * 401-ing, because there is no real authentication to fail: rejecting would
 * imply a security guarantee this app does not make. When real auth replaces
 * this, that fallback becomes the 401 and nothing else in the codebase changes —
 * every consumer already reads `req.currentUser`.
 */
export function currentUser(req: Request, _res: Response, next: NextFunction): void {
  const headerValue = req.header("x-user-id");
  req.currentUser = findUserById(headerValue) ?? DEFAULT_USER;
  next();
}
