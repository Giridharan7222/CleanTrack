import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodError, ZodType } from "zod";
import { ValidationError } from "../utils/errors";

/**
 * One factory that validates `body`, `params` and `query` against a single
 * schema and writes the *parsed* values back onto the request.
 *
 * Writing back matters: after this runs, `req.query.page` is a `number`, an
 * equipment `code` is uppercased and `cleanedAt` is a real `Date`. Controllers
 * and services therefore never re-parse or re-coerce, and there is exactly one
 * definition of what a valid request looks like.
 */

/**
 * Any schema shaped like a request. Each resource schema declares only the
 * parts it cares about, so `body`, `params` and `query` are all optional here.
 */
type RequestSchema = ZodType<{
  body?: unknown;
  params?: unknown;
  query?: unknown;
}>;

/**
 * Collapse Zod's issue list into `field → message`.
 *
 * Only the first message per field is kept — a form renders one error under one
 * input, and a list of five phrasings of "required" helps nobody. The `body.` /
 * `query.` prefix is stripped so the client sees the field name it actually sent.
 */
function toFieldErrors(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};

  for (const issue of error.issues) {
    const path = issue.path
      .filter((segment) => segment !== "body" && segment !== "params" && segment !== "query")
      .join(".");
    const key = path === "" ? "_" : path;
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }

  return fields;
}

export function validate(schema: RequestSchema): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      next(new ValidationError("Invalid request", toFieldErrors(result.error)));
      return;
    }

    const parsed = result.data as {
      body?: unknown;
      params?: unknown;
      query?: unknown;
    };

    if (parsed.body !== undefined) {
      req.body = parsed.body;
    }
    if (parsed.params !== undefined) {
      Object.assign(req.params, parsed.params);
    }
    if (parsed.query !== undefined) {
      // Express 5 defines `req.query` as a getter, so it cannot be assigned;
      // redefining the property is the supported way to replace it.
      Object.defineProperty(req, "query", {
        value: parsed.query,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }

    next();
  };
}
