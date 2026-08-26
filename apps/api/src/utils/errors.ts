/**
 * Typed application errors.
 *
 * Services throw these; the error middleware is the only place that knows how to
 * turn one into a response. That keeps HTTP concerns out of the service layer
 * while still letting a service say precisely what went wrong.
 */

export const ErrorCode = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  BAD_REQUEST: "BAD_REQUEST",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  /** Field path → message, for validation failures. */
  readonly fields?: Record<string, string>;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.status = HTTP_STATUS[code];
    this.fields = fields;
    Error.captureStackTrace?.(this, new.target);
  }
}

/** 422 — the request was well-formed but the values are unacceptable. */
export class ValidationError extends AppError {
  constructor(message = "Invalid request", fields?: Record<string, string>) {
    super(ErrorCode.VALIDATION_ERROR, message, fields);
  }
}

/** 400 — the request itself could not be understood. */
export class BadRequestError extends AppError {
  constructor(message = "Bad request") {
    super(ErrorCode.BAD_REQUEST, message);
  }
}

/** 401 — not signed in, or the session is no longer valid. */
export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(ErrorCode.UNAUTHORIZED, message);
  }
}

/** 403 — signed in, but not permitted to do this. */
export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do this") {
    super(ErrorCode.FORBIDDEN, message);
  }
}

/** 404 — the addressed resource does not exist (or is not visible on this path). */
export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(ErrorCode.NOT_FOUND, `${resource} not found`);
  }
}

/** 409 — the request conflicts with the current state of the system. */
export class ConflictError extends AppError {
  constructor(message = "Request conflicts with the current state") {
    super(ErrorCode.CONFLICT, message);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
