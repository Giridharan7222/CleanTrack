-- Seed CleanTrack cleaning records
-- Migration: V2002__seed_cleaning_records.sql
--
-- Generated rather than written out one row at a time: 104 hand-typed INSERTs
-- would be unreadable and impossible to adjust. Each machine gets a record
-- count and a cleaning cadence, and generate_series fills in the rest from
-- deterministic expressions — no random(), so two runs produce identical data.
--
-- Row counts are chosen to exercise the UI:
--   MIX-001  26 records — more than one page at the default limit of 20
--   GRAN-002  0 records — the empty state
-- and the rest vary so the equipment list's count column is not uniform.
--
-- `seq` is stored nowhere; it exists only so V2003 can address a specific
-- record as "the nth cleaning of this machine, newest first".

INSERT INTO cleaning_records (
  id, equipment_id, cleaned_by, cleaned_at, method, notes, status, created_at, updated_at
)
SELECT
  uuid_generate_v5('a0000000-0000-4000-8000-000000000000'::uuid, spec.code || ':' || seq),
  spec.id,

  -- Four operators in rotation, so `cleaned_by` is spread across the roster
  -- in config/users.ts rather than being one name repeated 104 times.
  (ARRAY['John Mathew', 'Rahul Deshpande', 'Priya Nair', 'Elena Rossi'])[(seq % 4) + 1],

  -- Each machine cleans on its own cadence, counting backwards from now.
  NOW() - ((seq + 1) * spec.interval_hours * INTERVAL '1 hour'),

  (ARRAY[
    'CIP', 'Manual Scrub', 'COP', 'Solvent Rinse', 'Steam Sterilisation', 'Ultrasonic Bath'
  ])[((seq + length(spec.code)) % 6) + 1],

  -- Two of the ten notes are NULL, so the "no notes" case appears naturally
  -- in the data rather than only in tests.
  (ARRAY[
    'Routine cleaning between production runs. No residue observed.',
    'Post-batch cleaning. Outlet gasket replaced during inspection.',
    'Rinse water conductivity 1.1 µS/cm — within specification.',
    'Extended contact time applied after product changeover.',
    NULL,
    'Visual inspection passed. Swab samples sent to QC for TOC analysis.',
    'Cleaning performed after a 72-hour idle period, per SOP-CL-014.',
    NULL,
    'Minor product build-up at the impeller shaft; removed manually.',
    'Final rinse sampled. Awaiting QC release before next batch.'
  ])[((seq + spec.records) % 10) + 1],

  -- Two in three verified. Most cleanings pass QA, which is what makes the
  -- pending ones worth spotting in the table.
  (CASE WHEN seq % 3 = 0 THEN 'PENDING' ELSE 'VERIFIED' END)::cleaning_status,

  NOW(),
  NOW()
FROM (
  VALUES
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'MIX-001',  26,  9),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'MIX-002',  11, 13),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'FILL-001', 14, 14),
    ('a0000000-0000-4000-8000-000000000004'::uuid, 'FILL-002',  9, 21),
    ('a0000000-0000-4000-8000-000000000005'::uuid, 'PACK-001',  4, 26),
    ('a0000000-0000-4000-8000-000000000007'::uuid, 'COAT-001', 12, 17),
    ('a0000000-0000-4000-8000-000000000008'::uuid, 'BLIS-001',  7, 30),
    ('a0000000-0000-4000-8000-000000000009'::uuid, 'WASH-001', 16, 11),
    ('a0000000-0000-4000-8000-00000000000a'::uuid, 'CAPS-003',  5, 34)
) AS spec(id, code, records, interval_hours)
CROSS JOIN LATERAL generate_series(0, spec.records - 1) AS seq
ON CONFLICT (id) DO NOTHING;
