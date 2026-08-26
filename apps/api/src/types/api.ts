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

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    /** Present on validation failures: field path → first message for that field. */
    fields?: Record<string, string>;
  };
}
