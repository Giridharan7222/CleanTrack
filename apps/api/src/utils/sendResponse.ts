import type { Response } from "express";
import type { PaginationMeta } from "../types/api";

/**
 * The two success envelopes, in one place so no controller hand-rolls a
 * response shape. Errors are emitted only by middleware/errorHandler.ts.
 */

export function sendOk<T>(res: Response, data: T): void {
  res.status(200).json({ data });
}

export function sendCreated<T>(res: Response, data: T): void {
  res.status(201).json({ data });
}

export function sendNoContent(res: Response): void {
  res.status(204).send();
}

export function sendPaginated<T>(res: Response, data: T[], pagination: PaginationMeta): void {
  res.status(200).json({ data, pagination });
}
