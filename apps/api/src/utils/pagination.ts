/**
 * Offset pagination helpers.
 *
 * Pagination happens in Postgres (LIMIT/OFFSET via Sequelize's
 * `findAndCountAll`), never by slicing a full result set in Node or in React.
 *
 * Note what is *not* here: parsing. Validating `page` and `limit` is the Zod
 * schemas' job (validation/common.schema.ts), so a bad value is rejected with a
 * 422 before any of this runs. These helpers only do arithmetic on values that
 * are already known-good, which is why they are trivially testable.
 */

import type { PaginationMeta } from "../types/api";

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
/**
 * The ceiling exists so a single request cannot ask the database for an
 * unbounded result set. 100 rows is well beyond what the UI renders at once.
 */
export const MAX_LIMIT = 100;

export interface PageParams {
  page: number;
  limit: number;
}

/** Translate a 1-based page number into the SQL OFFSET. */
export function toOffset({ page, limit }: PageParams): number {
  return (page - 1) * limit;
}

/**
 * Build the `pagination` block returned alongside a page of data.
 *
 * `totalPages` is 0 when there are no rows at all — an empty collection has no
 * pages. Reporting 1 would make a client believe there is a page to fetch.
 */
export function buildPaginationMeta(
  { page, limit }: PageParams,
  total: number,
): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}
