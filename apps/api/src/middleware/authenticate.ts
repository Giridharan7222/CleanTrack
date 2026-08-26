import type { NextFunction, Request, Response } from "express";
import { appConfig } from "../config/app";
import * as authService from "../services/auth.service";
import { UnauthorizedError } from "../utils/errors";

/**
 * Session handling.
 *
 * The token lives in an httpOnly cookie rather than localStorage. Both the Vite
 * dev server and the production nginx config proxy `/api` on the front-end's own
 * origin, so the cookie is same-site and needs no CORS gymnastics — and because
 * script cannot read it, an XSS bug cannot exfiltrate a session.
 *
 * This module is the only place `req.currentUser` is set. It replaced a header
 * that named whoever the caller claimed to be, and the swap touched nothing
 * else: every consumer already read `req.currentUser`.
 */

export const SESSION_COOKIE = "cleantrack_session";

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    // Secure only in production: a dev server on plain http would otherwise
    // have the cookie silently dropped.
    secure: appConfig.isProduction,
    // "lax" still sends the cookie on top-level navigation, so following a link
    // into the app keeps you signed in, while blocking it on cross-site form
    // posts and subresource requests — the CSRF vector that matters here.
    sameSite: "lax",
    path: "/",
    maxAge: appConfig.auth.sessionTtlHours * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  // The options must match those used to set it, or the browser keeps the
  // original cookie and "sign out" silently does nothing.
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: appConfig.isProduction,
    sameSite: "lax",
    path: "/",
  });
}

/**
 * Require a valid session. Rejects with 401 otherwise.
 *
 * The account is re-read on every request rather than trusted from the token's
 * claims. A token is a bearer credential valid until it expires; re-reading is
 * what makes a deleted account stop working immediately, and it means a renamed
 * user is attributed correctly from their next action onward.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE];

  if (!token) {
    next(new UnauthorizedError("You must be signed in to do this"));
    return;
  }

  const payload = authService.verifyToken(token);
  if (!payload) {
    next(new UnauthorizedError("Your session has expired. Please sign in again."));
    return;
  }

  const user = await authService.findSessionUser(payload.sub);
  if (!user) {
    // A valid token for an account that no longer exists.
    next(new UnauthorizedError("Your session is no longer valid. Please sign in again."));
    return;
  }

  req.currentUser = user;
  next();
}

/**
 * Populate `req.currentUser` when a session exists, but do not require one.
 *
 * Used by `GET /api/auth/me`, which the front-end calls on load to decide
 * whether to show the app or the sign-in page. That question has a legitimate
 * "no" answer, so it should not be an error.
 */
export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE];
  if (!token) {
    next();
    return;
  }

  const payload = authService.verifyToken(token);
  if (!payload) {
    next();
    return;
  }

  const user = await authService.findSessionUser(payload.sub);
  if (user) {
    req.currentUser = user;
  }
  next();
}
