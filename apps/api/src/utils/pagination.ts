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
export function buildPaginationMeta({ page, limit }: PageParams, total: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

// ─── Keyset (cursor) pagination ──────────────────────────────────────────────
/** The position of the last row returned, as an opaque token. */
export interface Cursor {
  /** ISO-8601 timestamp of the row's sort column. */
  ts: string;
  id: string;
}

export function encodeCursor(id: string, timestamp: Date | string): string {
  const payload: Cursor = { ts: new Date(timestamp).toISOString(), id };
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

/**
 * Decode a cursor, or return null if it is unusable.
 *
 * Null rather than throwing: a malformed cursor is almost always a stale link
 * or a truncated URL, and the useful response is the first page rather than an
 * error the user cannot act on.
 */
export function decodeCursor(token: string | undefined): Cursor | null {
  if (!token) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as Cursor).ts === "string" &&
      typeof (parsed as Cursor).id === "string" &&
      !Number.isNaN(Date.parse((parsed as Cursor).ts))
    ) {
      return parsed as Cursor;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Slice a page fetched with `limit + 1` rows.
 *
 * Fetching one extra row is how "is there more?" is answered without a second
 * COUNT query — if the extra row came back, there is at least one more page.
 */
export function sliceCursorPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  timestampOf: (row: T) => Date,
): { data: T[]; hasMore: boolean; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];

  return {
    data,
    hasMore,
    nextCursor: hasMore && last ? encodeCursor(last.id, timestampOf(last)) : null,
  };
}
