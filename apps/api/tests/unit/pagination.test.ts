import {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  buildPaginationMeta,
  decodeCursor,
  encodeCursor,
  sliceCursorPage,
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

describe("cursors", () => {
  const ID = "0f8e7d6c-5b4a-4392-8180-0a1b2c3d4e5f";
  const TS = new Date("2026-08-20T09:30:00.000Z");

  it("round-trips a position", () => {
    expect(decodeCursor(encodeCursor(ID, TS))).toEqual({
      id: ID,
      ts: "2026-08-20T09:30:00.000Z",
    });
  });

  it("is opaque, so clients cannot start constructing them", () => {
    const token = encodeCursor(ID, TS);

    // Not the raw values — a client that can read a cursor starts building
    // them, and the sort key becomes part of the public contract.
    expect(token).not.toContain(ID);
    expect(token).not.toContain("2026-08-20");
  });

  it("is URL-safe, since it travels in a query string", () => {
    expect(encodeCursor(ID, TS)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  /**
   * A malformed cursor is almost always a stale link or a truncated URL. The
   * useful response is the first page, not an error the user cannot act on.
   */
  it("returns null for anything unusable rather than throwing", () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor("")).toBeNull();
    expect(decodeCursor("not-base64!!")).toBeNull();
    expect(decodeCursor(Buffer.from("not json").toString("base64url"))).toBeNull();
    // Well-formed base64 JSON, but not a cursor.
    expect(decodeCursor(Buffer.from('{"foo":1}').toString("base64url"))).toBeNull();
    // Right shape, unparseable timestamp.
    expect(
      decodeCursor(Buffer.from(`{"id":"${ID}","ts":"never"}`).toString("base64url")),
    ).toBeNull();
  });
});

describe("sliceCursorPage", () => {
  const row = (id: string, ts: string) => ({ id, changedAt: new Date(ts) });
  const at = (r: { changedAt: Date }) => r.changedAt;

  /**
   * The caller fetches `limit + 1` rows. The extra row is how "is there more?"
   * is answered without a second COUNT query — and it must not be returned.
   */
  it("drops the probe row and reports more when it came back", () => {
    const rows = [
      row("a", "2026-08-20T10:00:00Z"),
      row("b", "2026-08-20T09:00:00Z"),
      row("c", "2026-08-20T08:00:00Z"),
    ];

    const page = sliceCursorPage(rows, 2, at);

    expect(page.data.map((r) => r.id)).toEqual(["a", "b"]);
    expect(page.hasMore).toBe(true);
    // The cursor points at the last *returned* row, not the probe.
    expect(decodeCursor(page.nextCursor!)).toEqual({
      id: "b",
      ts: "2026-08-20T09:00:00.000Z",
    });
  });

  it("reports no more when the page is not full", () => {
    const page = sliceCursorPage([row("a", "2026-08-20T10:00:00Z")], 2, at);

    expect(page.data).toHaveLength(1);
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeNull();
  });

  it("handles an exactly-full page with nothing after it", () => {
    const rows = [row("a", "2026-08-20T10:00:00Z"), row("b", "2026-08-20T09:00:00Z")];

    const page = sliceCursorPage(rows, 2, at);

    expect(page.data).toHaveLength(2);
    expect(page.hasMore).toBe(false);
  });

  it("handles an empty result", () => {
    const page = sliceCursorPage([], 10, at);

    expect(page.data).toEqual([]);
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeNull();
  });
});
