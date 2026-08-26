import type { CurrentUser } from "../config/users";

/**
 * Declaration merging so `req.currentUser` is typed everywhere without a cast.
 * It is populated by middleware/currentUser.ts, which is mounted before every
 * route, hence non-optional.
 */
declare global {
  namespace Express {
    interface Request {
      currentUser: CurrentUser;
    }
  }
}

export {};
