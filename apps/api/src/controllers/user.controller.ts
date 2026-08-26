import type { Request, Response } from "express";
import { USERS } from "../config/users";
import { sendOk } from "../utils/sendResponse";

/**
 * The roster the front-end's user switcher reads. Exists only because there is
 * no real authentication yet — see config/users.ts and NOTES.md.
 */
export async function list(_req: Request, res: Response): Promise<void> {
  sendOk(res, USERS);
}

/** Who the API considers the caller to be, given the `x-user-id` header. */
export async function me(req: Request, res: Response): Promise<void> {
  sendOk(res, req.currentUser);
}
