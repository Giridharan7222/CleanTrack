/**
 * The shapes the API returns. Kept in one place so the response helpers, the
 * controllers and the front-end's `types/api.ts` stay in agreement.
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SingleResponse<T> {
  data: T;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

/**
 * Keyset pagination metadata.
 *
 * Deliberately has no `total` or `totalPages` — that is the trade keyset makes.
 * Knowing how many rows exist means counting them, which is the work keyset
 * exists to avoid. `hasMore` answers the only question a "load more" control
 * actually asks.
 */
export interface CursorMeta {
  limit: number;
  hasMore: boolean;
  /** Pass back as `?cursor=` to fetch the next page. Null when exhausted. */
  nextCursor: string | null;
}

export interface CursorResponse<T> {
  data: T[];
  cursor: CursorMeta;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    /** Present on validation failures: field path → first message for that field. */
    fields?: Record<string, string>;
  };
}
