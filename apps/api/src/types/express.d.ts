import type { AuthUser } from "../services/auth.service";

/**
 * Declaration merging so `req.currentUser` is typed everywhere without a cast.
 *
 * Optional, because `optionalAuthenticate` leaves it unset for anonymous
 * callers. Routes behind `authenticate` can rely on it being present — that
 * middleware rejects the request otherwise — which is why the handlers there
 * assert it rather than re-checking.
 */
declare global {
  namespace Express {
    interface Request {
      currentUser?: AuthUser;
    }
  }
}

export {};
