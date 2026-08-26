import {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
  toOffset,
} from "../../src/utils/pagination";
import { paginationQuery } from "../../src/validation/common.schema";

/**
 * Pagination is split in two: Zod validates and defaults the inputs, and the
 * helpers do arithmetic on values already known to be valid. Both halves are
 * tested here, because "pagination done right" means the boundaries behave.
 */

describe("paginationQuery (validation)", () => {
  it("defaults page and limit when omitted", () => {
    const result = paginationQuery.parse({});

    expect(result).toEqual({ page: DEFAULT_PAGE, limit: DEFAULT_LIMIT });
  });

  it("coerces query-string numbers", () => {
    const result = paginationQuery.parse({ page: "3", limit: "50" });

    expect(result).toEqual({ page: 3, limit: 50 });
  });

  it("rejects page 0 rather than silently serving page 1", () => {
    const result = paginationQuery.safeParse({ page: "0" });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Page must be 1 or greater");
  });

  it("rejects a negative page", () => {
    expect(paginationQuery.safeParse({ page: "-5" }).success).toBe(false);
  });

  it("rejects a non-numeric page", () => {
    expect(paginationQuery.safeParse({ page: "abc" }).success).toBe(false);
  });

  it("rejects a fractional page", () => {
    expect(paginationQuery.safeParse({ page: "1.5" }).success).toBe(false);
  });

  it("accepts the maximum limit and rejects one above it", () => {
    expect(paginationQuery.safeParse({ limit: String(MAX_LIMIT) }).success).toBe(true);
    expect(paginationQuery.safeParse({ limit: String(MAX_LIMIT + 1) }).success).toBe(false);
  });

  it("rejects limit 0", () => {
    expect(paginationQuery.safeParse({ limit: "0" }).success).toBe(false);
  });
});

describe("toOffset", () => {
  it("is 0 for the first page", () => {
    expect(toOffset({ page: 1, limit: 20 })).toBe(0);
  });

  it("skips exactly one page worth of rows for page 2", () => {
    expect(toOffset({ page: 2, limit: 20 })).toBe(20);
  });

  it("scales with the page number", () => {
    expect(toOffset({ page: 5, limit: 10 })).toBe(40);
  });
});

describe("buildPaginationMeta", () => {
  it("reports the exact page count when the total divides evenly", () => {
    expect(buildPaginationMeta({ page: 1, limit: 10 }, 40)).toEqual({
      page: 1,
      limit: 10,
      total: 40,
      totalPages: 4,
    });
  });

  it("rounds up for a partial last page", () => {
    // 47 records at 10 per page: four full pages plus a page of 7.
    expect(buildPaginationMeta({ page: 1, limit: 10 }, 47).totalPages).toBe(5);
  });

  /**
   * An empty collection has no pages. Reporting 1 would tell a client there is
   * a page worth fetching, and UI page counters would read "Page 1 of 1" over
   * an empty table.
   */
  it("reports zero pages when there are no rows", () => {
    expect(buildPaginationMeta({ page: 1, limit: 20 }, 0)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });

  it("reports one page when the total is smaller than the limit", () => {
    expect(buildPaginationMeta({ page: 1, limit: 20 }, 3).totalPages).toBe(1);
  });

  it("echoes back the requested page even when it is past the end", () => {
    // The API does not clamp: asking for page 9 of a 2-page set returns an empty
    // data array with totalPages 2, which tells the client precisely what happened.
    expect(buildPaginationMeta({ page: 9, limit: 10 }, 15)).toEqual({
      page: 9,
      limit: 10,
      total: 15,
      totalPages: 2,
    });
  });
});
