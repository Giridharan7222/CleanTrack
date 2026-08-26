-- Seed CleanTrack audit history
-- Migration: V2003__seed_audit_history.sql
--
-- This file reproduces, in SQL, what services/cleaningRecord.service.ts does at
-- runtime. That duplication is the cost of seeding in the database rather than
-- through the application, and it is worth naming: these rows are written by
-- hand, so they demonstrate the audit *format* but prove nothing about the diff
-- engine. The tests are what prove that. See NOTES.md.
--
-- Two parts:
--   1. A CREATED entry for every record, built from the record's own columns —
--      derived rather than typed, so it cannot drift out of step with V2002.
--   2. Ten real edits: each one updates the record AND writes the matching
--      UPDATED entry describing only the fields that changed.
--
-- The `changes` shape matches calculateAuditDiff exactly:
--   { "field": { "old": <value|null>, "new": <value|null> } }
-- with every value rendered as a string (or null), and timestamps as ISO-8601.

-- ─── 1. CREATED: every tracked field as null → value ─────────────────────────

INSERT INTO audit_logs (id, cleaning_record_id, changed_by, changed_at, action, changes)
SELECT
  uuid_generate_v5('b0000000-0000-4000-8000-000000000000'::uuid, cr.id::text || ':created'),
  cr.id,
  -- Whoever logged the cleaning. Usually the operator; a supervisor enters
  -- every fifth one on their behalf, so `changed_by` and `cleaned_by` differ
  -- often enough to make the distinction visible in the UI.
  CASE
    WHEN (row_number() OVER (PARTITION BY cr.equipment_id ORDER BY cr.cleaned_at DESC) - 1) % 5 = 0
      THEN 'Priya Nair'
    ELSE cr.cleaned_by
  END,
  cr.created_at,
  'CREATED',
  jsonb_build_object(
    'cleanedBy', jsonb_build_object('old', NULL, 'new', to_jsonb(cr.cleaned_by)),
    'cleanedAt', jsonb_build_object(
      'old', NULL,
      -- The API stores timestamps as ISO-8601 with a Z suffix; match it exactly
      -- so a seeded entry is indistinguishable from a live one.
      'new', to_jsonb(to_char(cr.cleaned_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
    ),
    'method', jsonb_build_object('old', NULL, 'new', to_jsonb(cr.method)),
    'notes',  jsonb_build_object('old', NULL, 'new', to_jsonb(cr.notes)),
    'status', jsonb_build_object('old', NULL, 'new', to_jsonb(cr.status::text))
  )
FROM cleaning_records cr
ON CONFLICT (id) DO NOTHING;


-- ─── 2. UPDATED: ten real edits ──────────────────────────────────────────────
--
-- Each entry below names a record by (equipment code, position in that
-- machine's log ordered most-recently-cleaned first) — position 0 is therefore
-- the top row of the table in the UI, which is what makes these edits easy to
-- find when demonstrating the app.
--
-- The record is updated and the audit entry written together, inside this
-- migration's transaction — the same all-or-nothing guarantee the service
-- gives at runtime.

DO $$
DECLARE
  edit        RECORD;
  target_id   UUID;
  old_value   TEXT;
  new_changes JSONB;
  column_name TEXT;
  -- `status` is a Postgres enum, so a text parameter needs an explicit cast on
  -- the way in. Everything else is varchar/text and takes the value directly.
  value_expr  TEXT;
BEGIN
  FOR edit IN
    SELECT * FROM (VALUES
      -- (equipment code, 0-based position from newest, field, new value, who, minutes after creation)
      -- A method corrected, then the record verified — the most common sequence.
      ('MIX-001',  0, 'method', 'CIP',                                                          'David Chen',   30),
      ('MIX-001',  0, 'status', 'VERIFIED',                                                     'David Chen',   45),
      -- A note added by QA, then signed off by someone else.
      ('MIX-001',  3, 'notes',  'Re-cleaned after QA flagged residual product in the outlet valve.', 'David Chen',   60),
      ('MIX-001',  3, 'status', 'VERIFIED',                                                     'Sarah Okafor', 75),
      -- The operator was recorded incorrectly.
      ('MIX-001',  6, 'cleanedBy', 'Rahul Deshpande',                                           'Priya Nair',   90),
      -- A note that no longer applies is cleared — the value → null case.
      ('MIX-001',  6, 'notes',  NULL,                                                           'Priya Nair',   95),
      -- A validation engineer reclassifies the method used.
      ('WASH-001', 1, 'method', 'Ultrasonic Bath',                                              'Elena Rossi', 120),
      -- One record touched three times by three different people — the richest
      -- history in the dataset, and the one worth opening the audit panel on.
      ('COAT-001', 0, 'method', 'Solvent Rinse',                                                'David Chen',  150),
      ('COAT-001', 0, 'notes',  'Coating pan re-inspected under UV.',                           'Sarah Okafor',165),
      ('COAT-001', 0, 'status', 'VERIFIED',                                                     'Elena Rossi', 180)
    ) AS t(code, position, field, new_value, actor, minutes_after)
  LOOP
    SELECT cr.id INTO target_id
    FROM cleaning_records cr
    JOIN equipment e ON e.id = cr.equipment_id
    WHERE e.code = edit.code
    ORDER BY cr.cleaned_at DESC
    OFFSET edit.position LIMIT 1;

    IF target_id IS NULL THEN
      RAISE EXCEPTION 'Seed edit targets %[%], which does not exist', edit.code, edit.position;
    END IF;

    column_name := CASE edit.field
      WHEN 'cleanedBy' THEN 'cleaned_by'
      WHEN 'method'    THEN 'method'
      WHEN 'notes'     THEN 'notes'
      WHEN 'status'    THEN 'status'
    END;
    value_expr := CASE WHEN edit.field = 'status' THEN '$1::cleaning_status' ELSE '$1' END;

    -- Read the current value so the entry records a true old → new transition.
    EXECUTE format('SELECT %I::text FROM cleaning_records WHERE id = $1', column_name)
      INTO old_value USING target_id;

    -- The service writes no audit entry when nothing changed, so a seed edit
    -- that matches the stored value would silently produce no history and the
    -- fixture would demonstrate less than it claims. Fail loudly instead.
    IF old_value IS NOT DISTINCT FROM edit.new_value THEN
      RAISE EXCEPTION
        'Seed edit %[%].% changed nothing (already %) — pick a different value or record',
        edit.code, edit.position, edit.field, coalesce(old_value, 'NULL');
    END IF;

    EXECUTE format(
      'UPDATE cleaning_records SET %I = %s, updated_at = created_at + ($2 || '' minutes'')::interval WHERE id = $3',
      column_name,
      value_expr
    ) USING edit.new_value, edit.minutes_after, target_id;

    new_changes := jsonb_build_object(
      edit.field,
      jsonb_build_object('old', to_jsonb(old_value), 'new', to_jsonb(edit.new_value))
    );

    INSERT INTO audit_logs (id, cleaning_record_id, changed_by, changed_at, action, changes)
    SELECT
      uuid_generate_v5(
        'b0000000-0000-4000-8000-000000000000'::uuid,
        target_id::text || ':updated:' || edit.field || ':' || edit.minutes_after
      ),
      target_id,
      edit.actor,
      cr.created_at + (edit.minutes_after || ' minutes')::interval,
      'UPDATED',
      new_changes
    FROM cleaning_records cr
    WHERE cr.id = target_id
    ON CONFLICT (id) DO NOTHING;
  END LOOP;
END $$;
