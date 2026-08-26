import request from "supertest";
import app from "../../src/app";
import { Equipment } from "../../src/models";
import type { EquipmentStatus } from "../../src/types/domain";

/**
 * Test data builders. Equipment is created directly through the model because
 * it carries no audit behaviour — cleaning records deliberately are *not* built
 * this way, since the tests need them to go through the real API so their audit
 * entries are produced by the code under test.
 */

let codeCounter = 0;

export async function createEquipment(
  overrides: Partial<{ name: string; code: string; status: EquipmentStatus }> = {},
): Promise<Equipment> {
  codeCounter += 1;

  return Equipment.create({
    name: overrides.name ?? `Mixing Machine ${codeCounter}`,
    code: overrides.code ?? `EQ-${String(codeCounter).padStart(4, "0")}`,
    status: overrides.status ?? "ACTIVE",
  });
}

/** A valid cleaning-record request body, with overridable fields. */
export function cleaningRecordPayload(
  overrides: Partial<{
    cleanedBy: string;
    cleanedAt: string;
    method: string;
    notes: string | null;
    status: string;
  }> = {},
) {
  return {
    cleanedBy: "John Mathew",
    cleanedAt: new Date("2026-08-20T09:30:00.000Z").toISOString(),
    method: "CIP",
    notes: "Routine cleaning between production runs.",
    status: "PENDING",
    ...overrides,
  };
}

/**
 * Create an account and return its session cookie, ready to set on requests.
 *
 * Suites that only need *a* signed-in user call this once in `beforeEach`; the
 * auth suite exercises signup and login directly instead.
 */
export async function signInAs(
  name = "John Mathew",
  role: "OPERATOR" | "QA" | "SUPERVISOR" = "OPERATOR",
): Promise<string> {
  const email = `${name.toLowerCase().replace(/\s+/g, ".")}@cleantrack.test`;

  const response = await request(app)
    .post("/api/auth/signup")
    .send({ name, email, password: "integration-test-password", role })
    .expect(201);

  const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
  return (cookies ?? []).join("; ");
}
