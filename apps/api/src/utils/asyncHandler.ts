import type { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * Forward rejected promises to the error middleware.
 *
 * Express 5 already forwards async rejections, but wrapping explicitly keeps the
 * behaviour obvious at each route definition and independent of that version
 * detail.
 */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
