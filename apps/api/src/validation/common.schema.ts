import { z } from "zod";
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from "../utils/pagination";

/**
 * Building blocks shared by the resource schemas.
 */

export const uuidParam = z.string().uuid("Must be a valid UUID");

/**
 * Query-string numbers arrive as strings. `z.coerce` converts, then the
 * constraints reject anything nonsensical.
 *
 * Invalid values are a 422, not a silent clamp: a client sending `page=0` or
 * `limit=5000` has a bug, and quietly serving page 1 hides it. The one thing we
 * do accept silently is omission — that's what defaults are for.
 */
export const paginationQuery = z.object({
  page: z.coerce
    .number({ message: "Page must be a number" })
    .int("Page must be a whole number")
    .min(1, "Page must be 1 or greater")
    .default(DEFAULT_PAGE),
  limit: z.coerce
    .number({ message: "Limit must be a number" })
    .int("Limit must be a whole number")
    .min(1, "Limit must be 1 or greater")
    .max(MAX_LIMIT, `Limit must be ${MAX_LIMIT} or less`)
    .default(DEFAULT_LIMIT),
});

/** Trimmed, non-empty, length-capped text matching the column definition. */
export function requiredText(label: string, max: number) {
  return z
    .string({ message: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);
}
