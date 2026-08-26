import {
  AUDITED_FIELDS,
  buildCreationChanges,
  calculateAuditDiff,
  hasChanges,
  type AuditSnapshot,
} from "../../src/utils/auditDiff";

/**
 * The audit diff is the heart of the application: it decides what the permanent
 * regulatory record says changed. These tests pin down each rule it encodes.
 */

const CLEANED_AT = new Date("2026-08-20T09:30:00.000Z");

function snapshot(overrides: Partial<AuditSnapshot> = {}): AuditSnapshot {
  return {
    cleanedBy: "John Mathew",
    cleanedAt: CLEANED_AT,
    method: "CIP",
    notes: "Routine cleaning between production runs.",
    status: "PENDING",
    ...overrides,
  };
}

describe("calculateAuditDiff", () => {
  it("returns an empty diff when nothing changed", () => {
    const before = snapshot();

    const changes = calculateAuditDiff(before, {
      cleanedBy: before.cleanedBy,
      method: before.method,
      notes: before.notes,
      status: before.status,
    });

    expect(changes).toEqual({});
    expect(hasChanges(changes)).toBe(false);
  });

  it("records a single changed field and omits the rest", () => {
    const changes = calculateAuditDiff(snapshot(), { method: "Manual Scrub" });

    expect(changes).toEqual({
      method: { old: "CIP", new: "Manual Scrub" },
    });
  });

  it("records multiple changed fields in one diff", () => {
    const changes = calculateAuditDiff(snapshot(), {
      method: "Manual Scrub",
      status: "VERIFIED",
    });

    expect(changes).toEqual({
      method: { old: "CIP", new: "Manual Scrub" },
      status: { old: "PENDING", new: "VERIFIED" },
    });
  });

  it("omits unchanged fields even when they are submitted alongside changed ones", () => {
    const before = snapshot();

    const changes = calculateAuditDiff(before, {
      cleanedBy: before.cleanedBy, // unchanged
      method: "COP", // changed
      status: before.status, // unchanged
    });

    expect(Object.keys(changes)).toEqual(["method"]);
  });

  it("records null → value when a previously empty field is filled in", () => {
    const changes = calculateAuditDiff(snapshot({ notes: null }), {
      notes: "Swab samples sent to QC.",
    });

    expect(changes).toEqual({
      notes: { old: null, new: "Swab samples sent to QC." },
    });
  });

  it("records value → null when a field is explicitly cleared", () => {
    const changes = calculateAuditDiff(snapshot({ notes: "Residue observed." }), {
      notes: null,
    });

    expect(changes).toEqual({
      notes: { old: "Residue observed.", new: null },
    });
  });

  /**
   * The distinction this test protects: a PUT that does not mention `notes` is
   * saying "leave the notes alone", while `notes: null` is saying "clear them".
   * Treating the first as a change would fabricate history; treating the second
   * as a non-change would lose a real edit.
   */
  it("ignores fields that were not submitted at all", () => {
    const changes = calculateAuditDiff(snapshot({ notes: "Existing note." }), {
      status: "VERIFIED",
    });

    expect(changes).toEqual({ status: { old: "PENDING", new: "VERIFIED" } });
    expect(changes).not.toHaveProperty("notes");
  });

  it("distinguishes an omitted field from one explicitly set to null", () => {
    const before = snapshot({ notes: "Existing note." });

    expect(calculateAuditDiff(before, {})).toEqual({});
    expect(calculateAuditDiff(before, { notes: null })).toEqual({
      notes: { old: "Existing note.", new: null },
    });
  });

  /**
   * Dates reach the diff as a `Date` from the database and as an ISO string from
   * a request body. Without normalisation, re-submitting the same timestamp
   * would look like a change and pollute the trail on every save.
   */
  it("treats a Date and its own ISO string as equal", () => {
    const changes = calculateAuditDiff(snapshot(), {
      cleanedAt: CLEANED_AT.toISOString(),
    });

    expect(changes).toEqual({});
  });

  it("records a genuine timestamp change in ISO form", () => {
    const newDate = new Date("2026-08-21T14:00:00.000Z");

    const changes = calculateAuditDiff(snapshot(), { cleanedAt: newDate });

    expect(changes).toEqual({
      cleanedAt: {
        old: "2026-08-20T09:30:00.000Z",
        new: "2026-08-21T14:00:00.000Z",
      },
    });
  });

  /**
   * The allowlist is what stops internal columns leaking into a permanent
   * regulatory record if a caller ever spreads a whole object into an update.
   */
  it("ignores fields outside the audited allowlist", () => {
    const changes = calculateAuditDiff(snapshot(), {
      method: "COP",
      // Fields a careless caller might spread in — none of these are auditable.
      id: "a-different-id",
      equipmentId: "another-equipment",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    expect(Object.keys(changes)).toEqual(["method"]);
  });

  it("produces a deterministic key order regardless of patch key order", () => {
    const before = snapshot();
    const patchA = { status: "VERIFIED", method: "COP", cleanedBy: "David Chen" } as const;
    const patchB = { cleanedBy: "David Chen", status: "VERIFIED", method: "COP" } as const;

    expect(Object.keys(calculateAuditDiff(before, patchA))).toEqual(
      Object.keys(calculateAuditDiff(before, patchB)),
    );
    expect(Object.keys(calculateAuditDiff(before, patchA))).toEqual([
      "cleanedBy",
      "method",
      "status",
    ]);
  });

  it("is pure — it does not mutate the inputs", () => {
    const before = snapshot();
    const beforeCopy = { ...before };
    const patch = { method: "COP" };

    calculateAuditDiff(before, patch);

    expect(before).toEqual(beforeCopy);
    expect(patch).toEqual({ method: "COP" });
  });
});

describe("buildCreationChanges", () => {
  it("records every audited field as null → value", () => {
    const changes = buildCreationChanges(snapshot());

    expect(changes).toEqual({
      cleanedBy: { old: null, new: "John Mathew" },
      cleanedAt: { old: null, new: "2026-08-20T09:30:00.000Z" },
      method: { old: null, new: "CIP" },
      notes: { old: null, new: "Routine cleaning between production runs." },
      status: { old: null, new: "PENDING" },
    });
  });

  it("covers the full audited field set", () => {
    expect(Object.keys(buildCreationChanges(snapshot()))).toEqual([...AUDITED_FIELDS]);
  });

  it("represents an absent optional field as null → null", () => {
    const changes = buildCreationChanges(snapshot({ notes: null }));

    expect(changes.notes).toEqual({ old: null, new: null });
  });
});

describe("hasChanges", () => {
  it("is false for an empty diff and true otherwise", () => {
    expect(hasChanges({})).toBe(false);
    expect(hasChanges({ status: { old: "PENDING", new: "VERIFIED" } })).toBe(true);
  });
});
