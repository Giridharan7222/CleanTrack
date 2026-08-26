-- Correct the seeded timestamps
-- Migration: V2005__correct_seed_timestamps.sql
--
-- V2002 stamped every cleaning record with created_at = NOW(), and V2003 then
-- placed its audit entries at created_at + up to 180 minutes. Two consequences,
-- both visible the moment you use the app:
--
--   1. Seeded audit entries were dated **in the future**. A real edit made just
--      after seeding sorted *below* them in the history panel, because the trail
--      is ordered by changed_at descending. That is exactly the kind of quiet
--      wrongness a fixture should not introduce into the feature it exists to
--      demonstrate.
--   2. Every record's "Updated" column read "Just now", so a log supposedly
--      accumulated over weeks looked like it was written in one instant.
--
-- The fix re-anchors both to `cleaned_at`, which is already spread across the
-- past: a record is logged shortly after the cleaning it describes, and any
-- edits follow from there.
--
-- This is a correction migration rather than an edit to V2002/V2003, because
-- those have already been applied elsewhere and Flyway validates their checksums.

-- 1. A cleaning is logged 20 minutes after it is performed.
UPDATE cleaning_records
SET created_at = cleaned_at + INTERVAL '20 minutes',
    updated_at = cleaned_at + INTERVAL '20 minutes';

-- 2. The CREATED audit entry is that moment.
UPDATE audit_logs a
SET changed_at = cr.created_at
FROM cleaning_records cr
WHERE a.cleaning_record_id = cr.id
  AND a.action = 'CREATED';

-- 3. UPDATED entries follow, 15 minutes apart, preserving the order V2003 built.
--    The original offsets are not recoverable, but the sequence is — and the
--    sequence is what the history panel actually renders.
WITH ordered AS (
  SELECT
    a.id,
    cr.created_at + (row_number() OVER (
      PARTITION BY a.cleaning_record_id ORDER BY a.changed_at
    )) * INTERVAL '15 minutes' AS corrected_at
  FROM audit_logs a
  JOIN cleaning_records cr ON cr.id = a.cleaning_record_id
  WHERE a.action = 'UPDATED'
)
UPDATE audit_logs a
SET changed_at = ordered.corrected_at
FROM ordered
WHERE a.id = ordered.id;

-- 4. A record's updated_at is when it was last actually changed.
UPDATE cleaning_records cr
SET updated_at = latest.changed_at
FROM (
  SELECT cleaning_record_id, max(changed_at) AS changed_at
  FROM audit_logs
  WHERE action = 'UPDATED'
  GROUP BY cleaning_record_id
) AS latest
WHERE cr.id = latest.cleaning_record_id;

-- Nothing seeded may be dated in the future. If this fires, the offsets above
-- have outgrown the gap between the most recent cleaning and now.
DO $$
DECLARE
  future_rows INT;
BEGIN
  SELECT
    (SELECT count(*) FROM audit_logs WHERE changed_at > NOW())
    + (SELECT count(*) FROM cleaning_records WHERE created_at > NOW() OR updated_at > NOW())
  INTO future_rows;

  IF future_rows > 0 THEN
    RAISE EXCEPTION '% seeded rows are dated in the future', future_rows;
  END IF;
END $$;
