import request from "supertest";
import app from "../../src/app";
import { Equipment } from "../../src/models";
import { createEquipment, cleaningRecordPayload, signInAs } from "../setup/factories";

/**
 * Equipment CRUD, focused on the rules that are not obvious from the schema:
 * code uniqueness, code normalisation, and the deletion policy that protects
 * audit history.
 *
 * Every route here sits behind authentication, so each test runs as a signed-in
 * user. Whether the guard itself works is auth.test.ts's job, not this file's.
 */

let session = "";

beforeEach(async () => {
  session = await signInAs();
});

describe("equipment API", () => {
  describe("POST /api/equipment", () => {
    it("creates equipment and defaults its status to ACTIVE", async () => {
      const response = await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({ name: "Mixing Machine A", code: "MIX-001" })
        .expect(201);

      expect(response.body.data).toMatchObject({
        name: "Mixing Machine A",
        code: "MIX-001",
        status: "ACTIVE",
      });
      expect(response.body.data.id).toEqual(expect.any(String));
    });

    it("uppercases the code so casing cannot split one machine's history", async () => {
      const response = await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({ name: "Mixing Machine A", code: "mix-002" })
        .expect(201);

      expect(response.body.data.code).toBe("MIX-002");
    });

    it("409s on a duplicate code", async () => {
      await createEquipment({ code: "MIX-003" });

      const response = await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({ name: "Another Mixer", code: "MIX-003" })
        .expect(409);

      expect(response.body.error.code).toBe("CONFLICT");
      expect(response.body.error.message).toMatch(/already exists/i);
    });

    it("treats a differently cased duplicate as a duplicate", async () => {
      await createEquipment({ code: "MIX-004" });

      await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({ name: "Another Mixer", code: "mix-004" })
        .expect(409);
    });

    it("422s with per-field messages when required fields are missing", async () => {
      const response = await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({})
        .expect(422);

      expect(response.body.error.code).toBe("VALIDATION_ERROR");
      expect(response.body.error.fields).toEqual({
        name: "Name is required",
        code: "Code is required",
      });
    });

    it("422s on a whitespace-only name", async () => {
      const response = await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({ name: "   ", code: "MIX-005" })
        .expect(422);

      expect(response.body.error.fields.name).toBe("Name is required");
    });

    it("422s on an unknown status", async () => {
      await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .send({ name: "Mixer", code: "MIX-006", status: "BROKEN" })
        .expect(422);
    });
  });

  describe("GET /api/equipment/:id", () => {
    it("returns one equipment", async () => {
      const equipment = await createEquipment({ name: "Filling Machine B", code: "FILL-001" });

      const response = await request(app)
        .get(`/api/equipment/${equipment.id}`)
        .set("Cookie", session)
        .expect(200);

      expect(response.body.data).toMatchObject({ code: "FILL-001", name: "Filling Machine B" });
    });

    it("404s for an unknown id", async () => {
      await request(app)
        .get("/api/equipment/00000000-0000-4000-8000-000000000000")
        .set("Cookie", session)
        .expect(404);
    });

    it("422s for a malformed id rather than treating it as not found", async () => {
      const response = await request(app)
        .get("/api/equipment/not-a-uuid")
        .set("Cookie", session)
        .expect(422);

      expect(response.body.error.fields.id).toBe("Must be a valid UUID");
    });
  });

  describe("PUT /api/equipment/:id", () => {
    it("updates the supplied fields and leaves the rest alone", async () => {
      const equipment = await createEquipment({ name: "Old Name", code: "UPD-001" });

      const response = await request(app)
        .put(`/api/equipment/${equipment.id}`)
        .set("Cookie", session)
        .send({ name: "New Name" })
        .expect(200);

      expect(response.body.data.name).toBe("New Name");
      expect(response.body.data.code).toBe("UPD-001");
    });

    it("retires equipment", async () => {
      const equipment = await createEquipment({ code: "RET-001" });

      const response = await request(app)
        .put(`/api/equipment/${equipment.id}`)
        .set("Cookie", session)
        .send({ status: "RETIRED" })
        .expect(200);

      expect(response.body.data.status).toBe("RETIRED");
    });

    it("422s on an empty update body", async () => {
      const equipment = await createEquipment({ code: "UPD-002" });

      await request(app)
        .put(`/api/equipment/${equipment.id}`)
        .set("Cookie", session)
        .send({})
        .expect(422);
    });
  });

  describe("DELETE /api/equipment/:id", () => {
    it("deletes equipment that has no cleaning records", async () => {
      const equipment = await createEquipment({ code: "DEL-001" });

      await request(app)
        .delete(`/api/equipment/${equipment.id}`)
        .set("Cookie", session)
        .expect(204);

      expect(await Equipment.findByPk(equipment.id)).toBeNull();
    });

    /**
     * The core rule: cleaning history is a regulatory artefact, so equipment
     * that has been cleaned can only be retired, never deleted. The API explains
     * that instead of surfacing a foreign-key violation.
     */
    it("409s for equipment that has cleaning records, and keeps everything intact", async () => {
      const equipment = await createEquipment({ code: "DEL-002" });
      await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", session)
        .send(cleaningRecordPayload())
        .expect(201);

      const response = await request(app)
        .delete(`/api/equipment/${equipment.id}`)
        .set("Cookie", session)
        .expect(409);

      expect(response.body.error.code).toBe("CONFLICT");
      expect(response.body.error.message).toMatch(/RETIRED/);
      expect(await Equipment.findByPk(equipment.id)).not.toBeNull();
    });

    it("404s for an unknown id", async () => {
      await request(app)
        .delete("/api/equipment/00000000-0000-4000-8000-000000000000")
        .set("Cookie", session)
        .expect(404);
    });
  });

  describe("error handling", () => {
    it("404s with a structured error for an unknown route", async () => {
      const response = await request(app)
        .get("/api/does-not-exist")
        .set("Cookie", session)
        .expect(404);

      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("400s on a malformed JSON body", async () => {
      const response = await request(app)
        .post("/api/equipment")
        .set("Cookie", session)
        .set("Content-Type", "application/json")
        .send("{ not json")
        .expect(400);

      expect(response.body.error.code).toBe("BAD_REQUEST");
    });

    it("never includes a stack trace in an error response", async () => {
      const response = await request(app)
        .get("/api/equipment/not-a-uuid")
        .set("Cookie", session)
        .expect(422);

      expect(JSON.stringify(response.body)).not.toMatch(/at .*\(.*:\d+:\d+\)/);
      expect(response.body).not.toHaveProperty("stack");
    });
  });
});

describe("cleaning record validation", () => {
  it("422s on a future cleaning date", async () => {
    const equipment = await createEquipment({ code: "VAL-001" });
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const response = await request(app)
      .post(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .send(cleaningRecordPayload({ cleanedAt: tomorrow }))
      .expect(422);

    expect(response.body.error.fields.cleanedAt).toBe("Cleaned at cannot be in the future");
  });

  it("422s on a malformed datetime", async () => {
    const equipment = await createEquipment({ code: "VAL-002" });

    await request(app)
      .post(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .send(cleaningRecordPayload({ cleanedAt: "20th August" }))
      .expect(422);
  });

  it("accepts a record without notes and stores null", async () => {
    const equipment = await createEquipment({ code: "VAL-003" });

    const response = await request(app)
      .post(`/api/equipment/${equipment.id}/cleaning-records`)
      .set("Cookie", session)
      .send({
        cleanedBy: "John Mathew",
        cleanedAt: new Date("2026-08-20T09:30:00.000Z").toISOString(),
        method: "CIP",
      })
      .expect(201);

    expect(response.body.data.notes).toBeNull();
    expect(response.body.data.status).toBe("PENDING");
  });
});
