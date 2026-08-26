import { z } from "zod";
import { CLEANING_STATUSES } from "../types/domain";
import { paginationQuery, requiredText, uuidParam } from "./common.schema";
import { DEFAULT_LIMIT, MAX_LIMIT } from "../utils/pagination";

const cleaningStatus = z.enum(CLEANING_STATUSES, {
  message: `Status must be one of: ${CLEANING_STATUSES.join(", ")}`,
});

/**
 * ISO-8601 datetime, converted to a Date.
 *
 * A future cleaning date is rejected: you cannot log a cleaning that has not
 * happened yet, and letting one through would corrupt the chronology auditors
 * read. A small tolerance absorbs clock skew between the operator's browser and
 * the server.
 */
const CLOCK_SKEW_TOLERANCE_MS = 60_000;

const cleanedAt = z
  .string({ message: "Cleaned at is required" })
  .datetime({ offset: true, message: "Cleaned at must be a valid date and time" })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() <= Date.now() + CLOCK_SKEW_TOLERANCE_MS, {
    message: "Cleaned at cannot be in the future",
  });

/**
 * Notes are optional and nullable, and the difference is load-bearing for the
 * audit trail: omitting the key means "leave the notes alone", while sending
 * `null` means "clear them". calculateAuditDiff() relies on exactly that
 * distinction, so the schema must preserve it rather than defaulting one to the
 * other. An empty string is normalised to null so the two ways a form can say
 * "no notes" are stored identically.
 */
const notes = z
  .string()
  .trim()
  .max(2000, "Notes must be 2000 characters or fewer")
  .nullable()
  .transform((value) => (value === "" ? null : value));

export const createCleaningRecordSchema = z.object({
  params: z.object({ equipmentId: uuidParam }),
  body: z.object({
    cleanedBy: requiredText("Cleaned by", 120),
    cleanedAt,
    method: requiredText("Method", 80),
    notes: notes.optional().default(null),
    status: cleaningStatus.default("PENDING"),
  }),
});

export const updateCleaningRecordSchema = z.object({
  params: z.object({ id: uuidParam }),
  body: z
    .object({
      cleanedBy: requiredText("Cleaned by", 120).optional(),
      cleanedAt: cleanedAt.optional(),
      method: requiredText("Method", 80).optional(),
      notes: notes.optional(),
      status: cleaningStatus.optional(),
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: "Provide at least one field to update",
    }),
});

export const listCleaningRecordsSchema = z.object({
  params: z.object({ equipmentId: uuidParam }),
  query: paginationQuery.extend({
    status: cleaningStatus.optional(),
  }),
});

export const cleaningRecordIdSchema = z.object({
  params: z.object({ id: uuidParam }),
});

/**
 * The audit history is keyset-paginated, so its query is a cursor and a limit —
 * there is no `page`. A malformed cursor is not rejected: `decodeCursor`
 * returns null for one and the caller gets the first page, because a stale link
 * or a truncated URL is the likely cause and an error is not actionable.
 */
export const auditHistorySchema = z.object({
  params: z.object({ id: uuidParam }),
  query: z.object({
    cursor: z.string().max(512).optional(),
    limit: z.coerce
      .number({ message: "Limit must be a number" })
      .int("Limit must be a whole number")
      .min(1, "Limit must be 1 or greater")
      .max(MAX_LIMIT, `Limit must be ${MAX_LIMIT} or less`)
      .default(DEFAULT_LIMIT),
  }),
});

export type CreateCleaningRecordBody = z.infer<typeof createCleaningRecordSchema>["body"];
export type UpdateCleaningRecordBody = z.infer<typeof updateCleaningRecordSchema>["body"];
export type ListCleaningRecordsQuery = z.infer<typeof listCleaningRecordsSchema>["query"];
export type AuditHistoryQuery = z.infer<typeof auditHistorySchema>["query"];
