import type { ErrorRequestHandler, Request, RequestHandler, Response } from "express";
import {
  BaseError,
  DatabaseError,
  ForeignKeyConstraintError,
  UniqueConstraintError,
  ValidationError as SequelizeValidationError,
} from "sequelize";
import { appConfig } from "../config/app";
import { ErrorCode, HTTP_STATUS, isAppError } from "../utils/errors";
import type { ErrorResponse } from "../types/api";

/**
 * The single exit point for every failure.
 *
 * Two rules it exists to enforce:
 *   1. Clients always receive the same envelope, whatever went wrong.
 *   2. Nothing internal escapes — no stack traces, no driver messages, no SQL.
 *      Errors we raised deliberately carry a safe message; everything else is
 *      logged server-side and reported generically.
 */

function buildError(
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
): ErrorResponse {
  return { error: { code, message, ...(fields && { fields }) } };
}

/** Map a Sequelize failure onto our error vocabulary. */
function translateSequelizeError(error: BaseError): ErrorResponse | null {
  if (error instanceof UniqueConstraintError) {
    // The only unique constraint in the schema is equipment.code, so we can be
    // specific about what the caller needs to change.
    const field = Object.keys(error.fields ?? {})[0];
    return buildError(
      ErrorCode.CONFLICT,
      field === "code"
        ? "Equipment with this code already exists"
        : "A record with these values already exists",
      field ? { [field === "code" ? "code" : field]: "Already in use" } : undefined,
    );
  }

  if (error instanceof ForeignKeyConstraintError) {
    // With ON DELETE RESTRICT everywhere, this means someone tried to remove a
    // row that history still points at.
    return buildError(
      ErrorCode.CONFLICT,
      "This record is referenced by other records and cannot be removed",
    );
  }

  if (error instanceof SequelizeValidationError) {
    const fields: Record<string, string> = {};
    for (const item of error.errors) {
      if (item.path && !(item.path in fields)) {
        fields[item.path] = item.message;
      }
    }
    return buildError(ErrorCode.VALIDATION_ERROR, "Invalid request", fields);
  }

  if (error instanceof DatabaseError) {
    // Never surface the driver's message — it can contain SQL and column detail.
    return buildError(ErrorCode.INTERNAL_ERROR, "A database error occurred");
  }

  return null;
}

export const notFoundHandler: RequestHandler = (req: Request, res: Response) => {
  res
    .status(HTTP_STATUS.NOT_FOUND)
    .json(buildError(ErrorCode.NOT_FOUND, `Route ${req.method} ${req.originalUrl} not found`));
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (isAppError(error)) {
    res.status(error.status).json(buildError(error.code, error.message, error.fields));
    return;
  }

  if (error instanceof BaseError) {
    const translated = translateSequelizeError(error);
    if (translated) {
      const status = HTTP_STATUS[translated.error.code as ErrorCode] ?? 500;
      if (status >= 500) {
        console.error(`[error] ${req.method} ${req.originalUrl}`, error);
      }
      res.status(status).json(translated);
      return;
    }
  }

  // Malformed JSON bodies surface as a SyntaxError from express.json().
  if (error instanceof SyntaxError && "body" in error) {
    res
      .status(HTTP_STATUS.BAD_REQUEST)
      .json(buildError(ErrorCode.BAD_REQUEST, "Request body is not valid JSON"));
    return;
  }

  console.error(`[error] ${req.method} ${req.originalUrl}`, error);

  // Outside production the real message is genuinely useful while developing;
  // in production it could leak internals, so it is replaced wholesale.
  const message =
    !appConfig.isProduction && error instanceof Error
      ? error.message
      : "An unexpected error occurred";

  res.status(HTTP_STATUS.INTERNAL_ERROR).json(buildError(ErrorCode.INTERNAL_ERROR, message));
};
