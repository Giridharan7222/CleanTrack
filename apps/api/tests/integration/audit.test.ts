import request from "supertest";
import app from "../../src/app";
import { AuditLog, CleaningRecord } from "../../src/models";
import { createEquipment, cleaningRecordPayload, signInAs } from "../setup/factories";

/**
 * End-to-end audit behaviour against a real database.
 *
 * The unit tests prove the diff function is correct in isolation; these prove
 * the surrounding machinery — transactions, actor attribution, the no-op rule —
 * behaves correctly when it is actually wired to Postgres.
 */

// Two signed-in users, so "who changed this" is still a real question.
let OPERATOR = "";
let VERIFIER = "";

beforeEach(async () => {
  OPERATOR = await signInAs("John Mathew", "OPERATOR");
  VERIFIER = await signInAs("David Chen", "QA");
});

describe("audit trail", () => {
  describe("on create", () => {
    it("writes exactly one CREATED entry listing every field as null → value", async () => {
      const equipment = await createEquipment();

      const response = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(cleaningRecordPayload({ method: "CIP", status: "PENDING" }))
        .expect(201);

      const recordId = response.body.data.id;
      const logs = await AuditLog.findAll({ where: { cleaningRecordId: recordId } });

      expect(logs).toHaveLength(1);
      expect(logs[0]!.action).toBe("CREATED");
      expect(logs[0]!.changes).toEqual({
        cleanedBy: { old: null, new: "John Mathew" },
        cleanedAt: { old: null, new: "2026-08-20T09:30:00.000Z" },
        method: { old: null, new: "CIP" },
        notes: { old: null, new: "Routine cleaning between production runs." },
        status: { old: null, new: "PENDING" },
      });
    });

    it("attributes the entry to the acting user, not the person who cleaned", async () => {
      const equipment = await createEquipment();

      // David logs a cleaning that John performed.
      const response = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", VERIFIER)
        .send(cleaningRecordPayload({ cleanedBy: "John Mathew" }))
        .expect(201);

      const log = await AuditLog.findOne({
        where: { cleaningRecordId: response.body.data.id },
      });

      expect(log!.changedBy).toBe("David Chen");
      expect(response.body.data.cleanedBy).toBe("John Mathew");
    });

    it("rolls back the record when the audit entry cannot be written", async () => {
      const equipment = await createEquipment();

      // Force the audit insert to fail after the record insert has succeeded.
      // Without a shared transaction this would leave a cleaning record with no
      // history — the exact state the design exists to prevent.
      const auditCreate = jest
        .spyOn(AuditLog, "create")
        .mockRejectedValueOnce(new Error("audit store unavailable"));

      await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(cleaningRecordPayload())
        .expect(500);

      expect(await CleaningRecord.count()).toBe(0);
      expect(await AuditLog.count()).toBe(0);

      auditCreate.mockRestore();
    });
  });

  describe("on update", () => {
    it("records only the fields that changed", async () => {
      const equipment = await createEquipment();
      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(cleaningRecordPayload({ method: "CIP", status: "PENDING" }))
        .expect(201);

      const recordId = created.body.data.id;

      await request(app)
        .put(`/api/cleaning-records/${recordId}`)
        .set("Cookie", VERIFIER)
        .send({ method: "Manual Scrub", status: "VERIFIED" })
        .expect(200);

      const logs = await AuditLog.findAll({
        where: { cleaningRecordId: recordId },
        order: [["changed_at", "ASC"]],
      });

      expect(logs).toHaveLength(2);
      expect(logs[1]!.action).toBe("UPDATED");
      expect(logs[1]!.changedBy).toBe("David Chen");
      expect(logs[1]!.changes).toEqual({
        method: { old: "CIP", new: "Manual Scrub" },
        status: { old: "PENDING", new: "VERIFIED" },
      });
    });

    it("omits resubmitted fields whose values did not change", async () => {
      const equipment = await createEquipment();
      const payload = cleaningRecordPayload({ method: "CIP", status: "PENDING" });
      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(payload)
        .expect(201);

      // A form submit sends every field back, but only status actually differs.
      await request(app)
        .put(`/api/cleaning-records/${created.body.data.id}`)
        .set("Cookie", VERIFIER)
        .send({ ...payload, status: "VERIFIED" })
        .expect(200);

      const log = await AuditLog.findOne({
        where: { cleaningRecordId: created.body.data.id, action: "UPDATED" },
      });

      expect(Object.keys(log!.changes)).toEqual(["status"]);
    });

    /**
     * Saving a form without editing anything is a routine user action. Recording
     * it would add entries that assert a change occurred while naming no fields,
     * which actively misleads whoever reads the trail later.
     */
    it("writes no audit entry when nothing changed", async () => {
      const equipment = await createEquipment();
      const payload = cleaningRecordPayload();
      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(payload)
        .expect(201);

      const recordId = created.body.data.id;
      const before = await CleaningRecord.findByPk(recordId);

      await request(app)
        .put(`/api/cleaning-records/${recordId}`)
        .set("Cookie", VERIFIER)
        .send(payload)
        .expect(200);

      const logs = await AuditLog.findAll({ where: { cleaningRecordId: recordId } });
      const after = await CleaningRecord.findByPk(recordId);

      expect(logs).toHaveLength(1); // the CREATED entry only
      expect(logs[0]!.action).toBe("CREATED");
      // The row itself is untouched, so `updated_at` does not move either.
      expect(after!.updatedAt.getTime()).toBe(before!.updatedAt.getTime());
    });

    it("records clearing an optional field as value → null", async () => {
      const equipment = await createEquipment();
      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(cleaningRecordPayload({ notes: "Residue observed on the outlet valve." }))
        .expect(201);

      await request(app)
        .put(`/api/cleaning-records/${created.body.data.id}`)
        .set("Cookie", VERIFIER)
        .send({ notes: null })
        .expect(200);

      const log = await AuditLog.findOne({
        where: { cleaningRecordId: created.body.data.id, action: "UPDATED" },
      });

      expect(log!.changes).toEqual({
        notes: { old: "Residue observed on the outlet valve.", new: null },
      });
    });

    it("rolls back the update when the audit entry cannot be written", async () => {
      const equipment = await createEquipment();
      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(cleaningRecordPayload({ method: "CIP" }))
        .expect(201);

      const auditCreate = jest
        .spyOn(AuditLog, "create")
        .mockRejectedValueOnce(new Error("audit store unavailable"));

      await request(app)
        .put(`/api/cleaning-records/${created.body.data.id}`)
        .set("Cookie", VERIFIER)
        .send({ method: "Manual Scrub" })
        .expect(500);

      const record = await CleaningRecord.findByPk(created.body.data.id);

      expect(record!.method).toBe("CIP");
      expect(await AuditLog.count()).toBe(1); // only the CREATED entry survives

      auditCreate.mockRestore();
    });
  });

  describe("GET /api/cleaning-records/:id/audit — keyset pagination", () => {
    /** Create a record and edit it `edits` times, so it has edits+1 entries. */
    async function recordWithHistory(edits: number): Promise<string> {
      const equipment = await createEquipment();
      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", OPERATOR)
        .send(cleaningRecordPayload({ method: "Method 00" }))
        .expect(201);

      for (let i = 1; i <= edits; i += 1) {
        await request(app)
          .put(`/api/cleaning-records/${created.body.data.id}`)
          .set("Cookie", VERIFIER)
          .send({ method: `Method ${String(i).padStart(2, "0")}` })
          .expect(200);
      }

      return created.body.data.id;
    }

    it("returns the full history newest first", async () => {
      const recordId = await recordWithHistory(2);

      const response = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .set("Cookie", OPERATOR)
        .expect(200);

      expect(response.body.data.map((e: { action: string }) => e.action)).toEqual([
        "UPDATED",
        "UPDATED",
        "CREATED",
      ]);
      expect(response.body.cursor).toEqual({ limit: 20, hasMore: false, nextCursor: null });
    });

    /**
     * The response carries a cursor, not a page count. That is the trade keyset
     * makes: no total, and no way to jump to page 4.
     */
    it("reports a cursor rather than a total", async () => {
      const recordId = await recordWithHistory(0);

      const response = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .set("Cookie", OPERATOR)
        .expect(200);

      expect(response.body).not.toHaveProperty("pagination");
      expect(response.body.cursor).toHaveProperty("hasMore");
      expect(response.body.cursor).not.toHaveProperty("total");
    });

    it("hands back a cursor when more remain, and null when exhausted", async () => {
      const recordId = await recordWithHistory(4); // 5 entries

      const first = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .query({ limit: 2 })
        .set("Cookie", OPERATOR)
        .expect(200);

      expect(first.body.data).toHaveLength(2);
      expect(first.body.cursor.hasMore).toBe(true);
      expect(first.body.cursor.nextCursor).toEqual(expect.any(String));

      const last = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .query({ limit: 20 })
        .set("Cookie", OPERATOR)
        .expect(200);

      expect(last.body.cursor).toMatchObject({ hasMore: false, nextCursor: null });
    });

    /**
     * The property that actually matters: walking the cursor must visit every
     * entry exactly once. Entries written in the same instant share a
     * `changed_at`, which is precisely where a keyset without an id tiebreaker
     * repeats or skips a row.
     */
    it("walks the whole history exactly once, in order", async () => {
      const recordId = await recordWithHistory(6); // 7 entries

      const seen: string[] = [];
      let cursor: string | null = null;
      let requests = 0;

      do {
        // Annotated explicitly: `cursor` is read to build the request and
        // written from the result, which TypeScript sees as circular otherwise.
        const response: request.Response = await request(app)
          .get(`/api/cleaning-records/${recordId}/audit`)
          .query({ limit: 2, ...(cursor ? { cursor } : {}) })
          .set("Cookie", OPERATOR)
          .expect(200);

        seen.push(...response.body.data.map((e: { id: string }) => e.id));
        cursor = response.body.cursor.nextCursor;
        requests += 1;
      } while (cursor && requests < 10);

      expect(seen).toHaveLength(7);
      expect(new Set(seen).size).toBe(7); // no duplicates
      expect(requests).toBe(4); // 2 + 2 + 2 + 1
    });

    it("never returns an entry twice across adjacent pages", async () => {
      const recordId = await recordWithHistory(3); // 4 entries

      const first = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .query({ limit: 2 })
        .set("Cookie", OPERATOR)
        .expect(200);

      const second = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .query({ limit: 2, cursor: first.body.cursor.nextCursor })
        .set("Cookie", OPERATOR)
        .expect(200);

      const firstIds = first.body.data.map((e: { id: string }) => e.id);
      const secondIds = second.body.data.map((e: { id: string }) => e.id);

      expect(secondIds).toHaveLength(2);
      expect(firstIds.filter((id: string) => secondIds.includes(id))).toEqual([]);
    });

    /**
     * A stale link or a truncated URL is the likely source of a bad cursor, and
     * the first page is more useful than an error the reader cannot act on.
     */
    it("falls back to the first page for an unreadable cursor", async () => {
      const recordId = await recordWithHistory(2);

      const response = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .query({ cursor: "not-a-real-cursor" })
        .set("Cookie", OPERATOR)
        .expect(200);

      expect(response.body.data).toHaveLength(3);
    });

    it("422s on a limit above the maximum", async () => {
      const recordId = await recordWithHistory(0);

      const response = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .query({ limit: 1000 })
        .set("Cookie", OPERATOR)
        .expect(422);

      expect(response.body.error.fields.limit).toBe("Limit must be 100 or less");
    });

    it("404s for a record that does not exist", async () => {
      const response = await request(app)
        .get("/api/cleaning-records/00000000-0000-4000-8000-000000000000/audit")
        .set("Cookie", OPERATOR)
        .expect(404);

      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("422s for a malformed record id", async () => {
      const response = await request(app)
        .get("/api/cleaning-records/not-a-uuid/audit")
        .set("Cookie", OPERATOR)
        .expect(422);

      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });
  });
});
