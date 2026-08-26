import "reflect-metadata";
import database from "../config/database";
import { USERS, type CurrentUser } from "../config/users";
import { AuditLog, CleaningRecord, Equipment } from "../models";
import * as equipmentService from "../services/equipment.service";
import * as cleaningRecordService from "../services/cleaningRecord.service";
import type { CleaningStatus } from "../types/domain";

/**
 * Demo data.
 *
 * Everything is written through the real service layer rather than as raw
 * inserts, which means the seeded audit trail is produced by the same code path
 * a live edit uses. Hand-writing audit rows would make the most important part
 * of the app look right in a demo while proving nothing about whether it works —
 * and would quietly diverge the moment the diff logic changed.
 *
 * The data is deterministic: no randomness, so two runs produce identical
 * output and a screenshot taken today still matches tomorrow.
 *
 * Run with `npm run db:seed`. Idempotent — it clears the three tables first.
 */

const [OPERATOR, VERIFIER, SUPERVISOR, QA_MANAGER, OPERATOR_2, VALIDATION_ENGINEER] = USERS as [
  CurrentUser,
  CurrentUser,
  CurrentUser,
  CurrentUser,
  CurrentUser,
  CurrentUser,
];

/** Everyone who logs a cleaning, used to spread `cleanedBy` realistically. */
const CLEANERS = [OPERATOR, OPERATOR_2, SUPERVISOR, VALIDATION_ENGINEER];

const METHODS = [
  "CIP",
  "Manual Scrub",
  "COP",
  "Solvent Rinse",
  "Steam Sterilisation",
  "Ultrasonic Bath",
] as const;

const NOTES = [
  "Routine cleaning between production runs. No residue observed.",
  "Post-batch cleaning. Outlet gasket replaced during inspection.",
  "Rinse water conductivity 1.1 µS/cm — within specification.",
  "Extended contact time applied after product changeover.",
  null,
  "Visual inspection passed. Swab samples sent to QC for TOC analysis.",
  "Cleaning performed after a 72-hour idle period, per SOP-CL-014.",
  null,
  "Minor product build-up at the impeller shaft; removed manually.",
  "Final rinse sampled. Awaiting QC release before next batch.",
] as const;

/** Deterministic pick — the same index always yields the same value. */
function pick<T>(items: readonly T[], index: number): T {
  return items[index % items.length]!;
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

interface EquipmentSpec {
  name: string;
  code: string;
  status: "ACTIVE" | "RETIRED";
  /** How many cleaning records to generate. */
  records: number;
  /** Hours between consecutive cleanings, so each machine has its own cadence. */
  intervalHours: number;
}

/**
 * A small but plausible plant: mixing, filling, packaging, granulation,
 * coating, and a couple of retired units that keep their history.
 *
 * `MIX-001` deliberately carries more than one page of records so pagination is
 * exercised on first load; `GRAN-002` deliberately carries none so the empty
 * state is reachable without deleting anything.
 */
const EQUIPMENT: readonly EquipmentSpec[] = [
  { name: "Mixing Machine A", code: "MIX-001", status: "ACTIVE", records: 26, intervalHours: 9 },
  { name: "Mixing Machine B", code: "MIX-002", status: "ACTIVE", records: 11, intervalHours: 13 },
  { name: "Filling Machine B", code: "FILL-001", status: "ACTIVE", records: 14, intervalHours: 14 },
  { name: "Filling Line C", code: "FILL-002", status: "ACTIVE", records: 9, intervalHours: 21 },
  { name: "Packaging Machine C", code: "PACK-001", status: "RETIRED", records: 4, intervalHours: 26 },
  {
    name: "Fluid Bed Granulator D",
    code: "GRAN-002",
    status: "ACTIVE",
    records: 0,
    intervalHours: 0,
  },
  { name: "Tablet Coater E", code: "COAT-001", status: "ACTIVE", records: 12, intervalHours: 17 },
  { name: "Blister Packer F", code: "BLIS-001", status: "ACTIVE", records: 7, intervalHours: 30 },
  { name: "Vial Washer G", code: "WASH-001", status: "ACTIVE", records: 16, intervalHours: 11 },
  { name: "Capsule Filler H", code: "CAPS-003", status: "RETIRED", records: 5, intervalHours: 34 },
];

async function truncateAll(): Promise<void> {
  // CASCADE is safe and necessary here because we are deliberately resetting
  // the whole dataset; the RESTRICT constraints exist to stop *application*
  // code from orphaning history, not to block an explicit reset.
  await database.query(
    "TRUNCATE TABLE audit_logs, cleaning_records, equipment RESTART IDENTITY CASCADE",
  );
}

async function seed(): Promise<void> {
  console.info("[seed] connecting…");
  await database.authenticate();

  console.info("[seed] clearing existing data");
  await truncateAll();

  console.info(`[seed] creating ${EQUIPMENT.length} pieces of equipment`);
  const created = new Map<string, { id: string; records: { id: string }[] }>();

  for (const spec of EQUIPMENT) {
    const equipment = await equipmentService.create({
      name: spec.name,
      code: spec.code,
      status: spec.status,
    });

    const records: { id: string }[] = [];

    for (let i = 0; i < spec.records; i += 1) {
      // Two in three are verified — most cleanings pass QA, which is what makes
      // the pending ones worth spotting in the table.
      const status: CleaningStatus = i % 3 === 0 ? "PENDING" : "VERIFIED";
      // The person who logs it is usually, but not always, the person who cleaned.
      const cleaner = pick(CLEANERS, i);
      const logger = i % 4 === 0 ? SUPERVISOR : cleaner;

      records.push(
        await cleaningRecordService.create(
          equipment.id,
          {
            cleanedBy: cleaner.name,
            cleanedAt: hoursAgo((i + 1) * spec.intervalHours),
            method: pick(METHODS, i + spec.code.length),
            notes: pick(NOTES, i + spec.records),
            status,
          },
          logger,
        ),
      );
    }

    if (spec.records > 0) {
      console.info(`[seed]   ${spec.code}: ${spec.records} records`);
    }

    created.set(spec.code, { id: equipment.id, records });
  }

  /**
   * Real edits, so the audit panel opens onto genuine multi-actor histories
   * rather than a wall of identical CREATED entries. Each one exercises a
   * different shape of change: a correction, a verification, a cleared field,
   * and a record edited more than once by different people.
   */
  console.info("[seed] applying edits to build audit history");

  const mix = created.get("MIX-001")!;
  const wash = created.get("WASH-001")!;
  const coat = created.get("COAT-001")!;
  let edits = 0;

  /**
   * Apply one edit and insist it actually changed something.
   *
   * The service correctly writes no audit entry when a patch matches the stored
   * values, so an edit that happens to set a field to what it already held
   * silently produces no history — and the fixture then demonstrates less than
   * it claims. Failing loudly here is the point: a seed that quietly stops
   * showing the feature is worse than one that breaks.
   */
  const edit = async (
    recordId: string,
    patch: Parameters<typeof cleaningRecordService.update>[1],
    actor: CurrentUser,
    label: string,
  ) => {
    const before = await AuditLog.count({ where: { cleaningRecordId: recordId } });
    await cleaningRecordService.update(recordId, patch, actor);
    const after = await AuditLog.count({ where: { cleaningRecordId: recordId } });

    if (after === before) {
      throw new Error(
        `Seed edit "${label}" changed nothing — the patch matches the record's current values, ` +
          `so no audit entry was written. Pick different values or a different record.`,
      );
    }

    edits += 1;
  };

  // Records at an index divisible by three were created PENDING (see above), so
  // those are the ones a verification actually moves.

  // A method corrected and then verified — the most common real sequence.
  await edit(mix.records[0]!.id, { method: "CIP" }, VERIFIER, "MIX-001 #0 method");
  await edit(mix.records[0]!.id, { status: "VERIFIED" }, VERIFIER, "MIX-001 #0 verify");

  // A note added by QA, then the record signed off by a different person.
  await edit(
    mix.records[3]!.id,
    { notes: "Re-cleaned after QA flagged residual product in the outlet valve." },
    VERIFIER,
    "MIX-001 #3 note",
  );
  await edit(mix.records[3]!.id, { status: "VERIFIED" }, QA_MANAGER, "MIX-001 #3 verify");

  // The operator was recorded incorrectly and the note no longer applies —
  // three fields in one entry, including a value cleared to null.
  await edit(
    mix.records[6]!.id,
    { cleanedBy: OPERATOR_2.name, method: "COP", notes: null },
    SUPERVISOR,
    "MIX-001 #6 correction",
  );

  // A validation engineer reclassifies the method used.
  await edit(
    wash.records[1]!.id,
    { method: "Ultrasonic Bath" },
    VALIDATION_ENGINEER,
    "WASH-001 #1 method",
  );
  await edit(wash.records[9]!.id, { status: "VERIFIED" }, QA_MANAGER, "WASH-001 #9 verify");

  // A record edited three times by three different people — the richest history
  // in the dataset, and the one worth opening the audit panel on.
  await edit(coat.records[0]!.id, { method: "Solvent Rinse" }, VERIFIER, "COAT-001 #0 method");
  await edit(
    coat.records[0]!.id,
    { notes: "Coating pan re-inspected under UV." },
    QA_MANAGER,
    "COAT-001 #0 note",
  );
  await edit(
    coat.records[0]!.id,
    { status: "VERIFIED" },
    VALIDATION_ENGINEER,
    "COAT-001 #0 verify",
  );

  const [equipmentCount, recordCount, auditCount] = await Promise.all([
    Equipment.count(),
    CleaningRecord.count(),
    AuditLog.count(),
  ]);

  console.info(
    `[seed] done — ${USERS.length} users, ${equipmentCount} equipment, ${recordCount} cleaning records, ` +
      `${auditCount} audit entries (${recordCount} created + ${edits} updated)`,
  );
  console.info("[seed]   MIX-001 has 26 records, so pagination is visible immediately");
  console.info("[seed]   GRAN-002 has none, so the empty state is reachable");
  console.info("[seed]   COAT-001's first record has a three-actor audit history");
}

seed()
  .then(() => database.close())
  .then(() => process.exit(0))
  .catch(async (error: unknown) => {
    console.error("[seed] failed:", error);
    await database.close().catch(() => undefined);
    process.exit(1);
  });
