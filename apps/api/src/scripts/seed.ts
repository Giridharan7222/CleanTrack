import "reflect-metadata";
import database from "../config/database";
import { USERS } from "../config/users";
import { Equipment } from "../models";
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
 * Run with `npm run db:seed`. Idempotent: it clears the three tables first, so
 * re-running gives the same result rather than accumulating duplicates.
 */

const OPERATOR = USERS[0]!;
const VERIFIER = USERS[1]!;
const SUPERVISOR = USERS[2]!;

const METHODS = ["CIP", "Manual Scrub", "COP", "Solvent Rinse", "Steam Sterilisation"] as const;

const NOTES = [
  "Routine cleaning between production runs. No residue observed.",
  "Post-batch cleaning. Gasket replaced during inspection.",
  "Rinse water conductivity within specification.",
  "Extended contact time applied after product changeover.",
  null,
  "Visual inspection passed. Swab samples sent to QC.",
] as const;

/** Deterministic pick, so the seed produces the same data on every run. */
function pick<T>(items: readonly T[], index: number): T {
  return items[index % items.length]!;
}

/** `daysAgo` days before now, at a plausible shift hour. */
function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function truncateAll(): Promise<void> {
  // CASCADE is safe and necessary here because we are deliberately resetting
  // the whole dataset; the RESTRICT constraints exist to stop *application*
  // code from orphaning history, not to block an explicit reset.
  await database.query(
    'TRUNCATE TABLE audit_logs, cleaning_records, equipment RESTART IDENTITY CASCADE',
  );
}

async function seed(): Promise<void> {
  console.info("[seed] connecting…");
  await database.authenticate();

  console.info("[seed] clearing existing data");
  await truncateAll();

  console.info("[seed] creating equipment");
  const mixer = await equipmentService.create({
    name: "Mixing Machine A",
    code: "MIX-001",
    status: "ACTIVE",
  });
  const filler = await equipmentService.create({
    name: "Filling Machine B",
    code: "FILL-001",
    status: "ACTIVE",
  });
  const packer = await equipmentService.create({
    name: "Packaging Machine C",
    code: "PACK-001",
    status: "RETIRED",
  });
  const granulator = await equipmentService.create({
    name: "Fluid Bed Granulator D",
    code: "GRAN-002",
    status: "ACTIVE",
  });

  // 26 records on the mixer: more than one page at the default limit of 20, so
  // pagination is visibly exercised the moment the app opens.
  console.info("[seed] creating cleaning records for MIX-001");
  const mixerRecords = [];
  for (let i = 0; i < 26; i += 1) {
    const status: CleaningStatus = i % 3 === 0 ? "PENDING" : "VERIFIED";
    const actor = i % 2 === 0 ? OPERATOR : SUPERVISOR;

    mixerRecords.push(
      await cleaningRecordService.create(
        mixer.id,
        {
          cleanedBy: pick([OPERATOR.name, SUPERVISOR.name, VERIFIER.name], i),
          cleanedAt: hoursAgo((i + 1) * 9),
          method: pick(METHODS, i),
          notes: pick(NOTES, i),
          status,
        },
        actor,
      ),
    );
  }

  console.info("[seed] creating cleaning records for FILL-001");
  for (let i = 0; i < 7; i += 1) {
    await cleaningRecordService.create(
      filler.id,
      {
        cleanedBy: pick([SUPERVISOR.name, OPERATOR.name], i),
        cleanedAt: hoursAgo((i + 1) * 14),
        method: pick(METHODS, i + 2),
        notes: pick(NOTES, i + 3),
        status: i % 2 === 0 ? "PENDING" : "VERIFIED",
      },
      SUPERVISOR,
    );
  }

  console.info("[seed] creating cleaning records for PACK-001");
  for (let i = 0; i < 3; i += 1) {
    await cleaningRecordService.create(
      packer.id,
      {
        cleanedBy: OPERATOR.name,
        cleanedAt: hoursAgo(720 + i * 24),
        method: "Manual Scrub",
        notes: "Final cleaning before the unit was retired from service.",
        status: "VERIFIED",
      },
      OPERATOR,
    );
  }

  // Real edits by a second user, so the audit panel shows genuine multi-actor
  // histories on first load rather than a wall of identical CREATED entries.
  console.info("[seed] applying edits to build audit history");

  const first = mixerRecords[0]!;
  await cleaningRecordService.update(
    first.id,
    { method: "Manual Scrub", status: "VERIFIED" },
    VERIFIER,
  );

  const second = mixerRecords[1]!;
  await cleaningRecordService.update(
    second.id,
    { notes: "Re-cleaned after QA flagged residual product in the outlet valve." },
    VERIFIER,
  );
  await cleaningRecordService.update(second.id, { status: "VERIFIED" }, SUPERVISOR);

  const third = mixerRecords[3]!;
  await cleaningRecordService.update(
    third.id,
    { cleanedBy: VERIFIER.name, method: "COP", notes: null },
    SUPERVISOR,
  );

  const equipmentCount = await Equipment.count();
  console.info(
    `[seed] done — ${equipmentCount} equipment, ${mixerRecords.length + 10} cleaning records (${granulator.code} intentionally left empty to show the empty state)`,
  );
}

seed()
  .then(() => database.close())
  .then(() => process.exit(0))
  .catch(async (error: unknown) => {
    console.error("[seed] failed:", error);
    await database.close().catch(() => undefined);
    process.exit(1);
  });
