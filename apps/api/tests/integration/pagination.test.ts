import request from "supertest";
import app from "../../src/app";
import { createEquipment, cleaningRecordPayload, signInAs } from "../setup/factories";
import type { Equipment } from "../../src/models";

/**
 * Pagination against a real database.
 *
 * The unit tests cover the arithmetic; these confirm the queries themselves —
 * that LIMIT/OFFSET is applied in Postgres, that page boundaries do not drop or
 * duplicate rows, and that filters and pagination compose correctly.
 */

let session = "";

beforeEach(async () => {
  session = await signInAs();
});

/** Create `count` records in a known order, oldest first. */
async function seedRecords(
  equipment: Equipment,
  count: number,
  overrides: (index: number) => Partial<{ method: string; status: string }> = () => ({}),
): Promise<string[]> {
  const ids: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const response = await request(app)
      .post(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .send(
        cleaningRecordPayload({
          method: `Method ${String(i).padStart(2, "0")}`,
          ...overrides(i),
        }),
      )
      .expect(201);

    ids.push(response.body.data.id);
  }

  return ids;
}

describe("GET /api/equipment/:equipmentId/cleaning-records — pagination", () => {
  it("returns the first page with correct metadata", async () => {
    const equipment = await createEquipment();
    await seedRecords(equipment, 25);

    const response = await request(app)
      .get(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .query({ page: 1, limit: 10 })
      .expect(200);

    expect(response.body.data).toHaveLength(10);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
  });

  it("returns a different, non-overlapping set on page 2", async () => {
    const equipment = await createEquipment();
    await seedRecords(equipment, 25);

    const [pageOne, pageTwo] = await Promise.all([
      request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ page: 1, limit: 10 })
        .expect(200),
      request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ page: 2, limit: 10 })
        .expect(200),
    ]);

    const idsOne = pageOne.body.data.map((r: { id: string }) => r.id);
    const idsTwo = pageTwo.body.data.map((r: { id: string }) => r.id);

    expect(idsTwo).toHaveLength(10);
    expect(idsOne.filter((id: string) => idsTwo.includes(id))).toEqual([]);
  });

  it("returns the remainder on the last, partial page", async () => {
    const equipment = await createEquipment();
    await seedRecords(equipment, 25);

    const response = await request(app)
      .get(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .query({ page: 3, limit: 10 })
      .expect(200);

    expect(response.body.data).toHaveLength(5);
    expect(response.body.pagination.totalPages).toBe(3);
  });

  /**
   * Walking every page must visit each record exactly once. This is the property
   * that actually matters to a user paging through a log, and the one an
   * unstable sort order silently breaks.
   */
  it("covers every record exactly once across all pages", async () => {
    const equipment = await createEquipment();
    const created = await seedRecords(equipment, 25);

    const seen: string[] = [];
    for (const page of [1, 2, 3]) {
      const response = await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ page, limit: 10 })
        .expect(200);
      seen.push(...response.body.data.map((r: { id: string }) => r.id));
    }

    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
    expect([...seen].sort()).toEqual([...created].sort());
  });

  /**
   * Ordered by when the cleaning happened, not when the row was written — a
   * cleaning logged late still belongs at its own point in time.
   */
  it("orders by cleanedAt, most recent first", async () => {
    const equipment = await createEquipment();

    // Inserted oldest-cleaning-first, so insertion order is the reverse of the
    // expected result. Sorting by created_at would return these backwards.
    const cleaningDates = [
      "2026-08-10T09:00:00.000Z",
      "2026-08-14T09:00:00.000Z",
      "2026-08-12T09:00:00.000Z",
      "2026-08-16T09:00:00.000Z",
    ];
    for (const cleanedAt of cleaningDates) {
      await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .send(cleaningRecordPayload({ cleanedAt }))
        .expect(201);
    }

    const response = await request(app)
      .get(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .expect(200);

    expect(response.body.data.map((r: { cleanedAt: string }) => r.cleanedAt)).toEqual([
      "2026-08-16T09:00:00.000Z",
      "2026-08-14T09:00:00.000Z",
      "2026-08-12T09:00:00.000Z",
      "2026-08-10T09:00:00.000Z",
    ]);
  });

  it("returns an empty page past the end without inventing pages", async () => {
    const equipment = await createEquipment();
    await seedRecords(equipment, 15);

    const response = await request(app)
      .get(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .query({ page: 9, limit: 10 })
      .expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toEqual({
      page: 9,
      limit: 10,
      total: 15,
      totalPages: 2,
    });
  });

  it("reports zero pages for equipment with no records", async () => {
    const equipment = await createEquipment();

    const response = await request(app)
      .get(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });

  it("defaults to page 1 with a limit of 20", async () => {
    const equipment = await createEquipment();
    await seedRecords(equipment, 25);

    const response = await request(app)
      .get(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .expect(200);

    expect(response.body.data).toHaveLength(20);
    expect(response.body.pagination.page).toBe(1);
    expect(response.body.pagination.limit).toBe(20);
  });

  describe("filtering", () => {
    it("counts only matching rows when filtering by status", async () => {
      const equipment = await createEquipment();
      // 9 records: indexes 0,3,6 are PENDING, the rest VERIFIED.
      await seedRecords(equipment, 9, (i) => ({
        status: i % 3 === 0 ? "PENDING" : "VERIFIED",
      }));

      const response = await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ status: "VERIFIED" })
        .expect(200);

      expect(response.body.data).toHaveLength(6);
      expect(response.body.pagination.total).toBe(6);
      expect(response.body.data.every((r: { status: string }) => r.status === "VERIFIED")).toBe(
        true,
      );
    });

    it("paginates within the filtered set, not the whole table", async () => {
      const equipment = await createEquipment();
      await seedRecords(equipment, 12, (i) => ({
        status: i % 2 === 0 ? "PENDING" : "VERIFIED",
      }));

      const response = await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ status: "PENDING", page: 2, limit: 4 })
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination).toEqual({
        page: 2,
        limit: 4,
        total: 6,
        totalPages: 2,
      });
    });

    it("scopes records to their own equipment", async () => {
      const mixer = await createEquipment({ code: "MIX-100" });
      const filler = await createEquipment({ code: "FILL-100" });
      await seedRecords(mixer, 4);
      await seedRecords(filler, 7);

      const response = await request(app)
        .get(`/api/equipment/${filler.id}/cleaning-records`)
        .set("Cookie", session)
        .expect(200);

      expect(response.body.pagination.total).toBe(7);
      expect(
        response.body.data.every((r: { equipmentId: string }) => r.equipmentId === filler.id),
      ).toBe(true);
    });
  });

  describe("invalid parameters", () => {
    it("422s on page 0 rather than clamping to page 1", async () => {
      const equipment = await createEquipment();

      const response = await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ page: 0 })
        .expect(422);

      expect(response.body.error.code).toBe("VALIDATION_ERROR");
      expect(response.body.error.fields.page).toBe("Page must be 1 or greater");
    });

    it("422s on a limit above the maximum", async () => {
      const equipment = await createEquipment();

      const response = await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ limit: 1000 })
        .expect(422);

      expect(response.body.error.fields.limit).toBe("Limit must be 100 or less");
    });

    it("422s on a non-numeric page", async () => {
      const equipment = await createEquipment();

      await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ page: "abc" })
        .expect(422);
    });

    it("422s on an unknown status filter", async () => {
      const equipment = await createEquipment();

      const response = await request(app)
        .get(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .query({ status: "ARCHIVED" })
        .expect(422);

      expect(response.body.error.fields.status).toContain("PENDING");
    });

    it("404s for equipment that does not exist", async () => {
      const response = await request(app)
        .get("/api/equipment/00000000-0000-4000-8000-000000000000/cleaning-records")
        .set("Cookie", session)
        .expect(404);

      expect(response.body.error.code).toBe("NOT_FOUND");
    });
  });
});

describe("GET /api/equipment — pagination", () => {
  it("paginates the equipment list and reports the record count per row", async () => {
    const first = await createEquipment({ name: "Alpha Mixer", code: "ALPHA-1" });
    await createEquipment({ name: "Beta Filler", code: "BETA-1" });
    await createEquipment({ name: "Gamma Packer", code: "GAMMA-1" });
    await seedRecords(first, 3);

    const response = await request(app)
      .get("/api/equipment")
      .set("Cookie", session)
      .query({ limit: 2 })
      .expect(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    // Ordered by name, so Alpha is first — and carries its three records.
    expect(response.body.data[0].cleaningRecordCount).toBe(3);
    expect(response.body.data[1].cleaningRecordCount).toBe(0);
  });

  it("filters by status and searches name or code", async () => {
    await createEquipment({ name: "Mixing Machine A", code: "MIX-500", status: "ACTIVE" });
    await createEquipment({ name: "Filling Machine B", code: "FILL-500", status: "ACTIVE" });
    await createEquipment({ name: "Packaging Machine C", code: "PACK-500", status: "RETIRED" });

    const retired = await request(app)
      .get("/api/equipment")
      .set("Cookie", session)
      .query({ status: "RETIRED" })
      .expect(200);
    expect(retired.body.pagination.total).toBe(1);

    const byName = await request(app)
      .get("/api/equipment")
      .set("Cookie", session)
      .query({ search: "mixing" })
      .expect(200);
    expect(byName.body.pagination.total).toBe(1);

    const byCode = await request(app)
      .get("/api/equipment")
      .set("Cookie", session)
      .query({ search: "FILL-5" })
      .expect(200);
    expect(byCode.body.data[0].code).toBe("FILL-500");
  });
});
