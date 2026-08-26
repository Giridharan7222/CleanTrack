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

  describe("GET /api/cleaning-records/:id/audit", () => {
    it("returns the full history newest first", async () => {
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
        .send({ method: "Manual Scrub" })
        .expect(200);

      await request(app)
        .put(`/api/cleaning-records/${recordId}`)
        .set("Cookie", VERIFIER)
        .send({ status: "VERIFIED" })
        .expect(200);

      const response = await request(app)
        .get(`/api/cleaning-records/${recordId}/audit`)
        .set("Cookie", OPERATOR)
        .expect(200);

      expect(response.body.data).toHaveLength(3);
      expect(response.body.data.map((entry: { action: string }) => entry.action)).toEqual([
        "UPDATED",
        "UPDATED",
        "CREATED",
      ]);
      expect(response.body.data[0].changes).toEqual({
        status: { old: "PENDING", new: "VERIFIED" },
      });
      expect(response.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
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
