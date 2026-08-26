-- Seed CleanTrack user accounts
-- Migration: V2004__seed_users.sql
--
-- The six people the earlier seed files already attribute work to. Creating
-- them here rather than earlier keeps the ordering honest: V2003 was written
-- before authentication existed, so its audit rows carry names only. This file
-- creates the accounts and links those rows to them.
--
-- All six share the password below. That is acceptable for a demo fixture and
-- unacceptable anywhere else, which is why the README says so plainly rather
-- than leaving it to be discovered.
--
--   Password: CleanTrack2026!
--
-- The digest is a real bcrypt hash at cost 12, generated once and pasted here.
-- Postgres has no bcrypt without pgcrypto, and adding an extension purely to
-- hash a fixture password would be the wrong trade.

INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'John Mathew',     'john.mathew@cleantrack.test',     '$2b$12$xFWzX6q0Ty54pWXNtNb0iuK4arhZ8PugrnQMhFrT3OaD3l7Wf5IVq', 'OPERATOR',   NOW(), NOW()),
  ('c0000000-0000-4000-8000-000000000002', 'David Chen',      'david.chen@cleantrack.test',      '$2b$12$xFWzX6q0Ty54pWXNtNb0iuK4arhZ8PugrnQMhFrT3OaD3l7Wf5IVq', 'QA',         NOW(), NOW()),
  ('c0000000-0000-4000-8000-000000000003', 'Priya Nair',      'priya.nair@cleantrack.test',      '$2b$12$xFWzX6q0Ty54pWXNtNb0iuK4arhZ8PugrnQMhFrT3OaD3l7Wf5IVq', 'SUPERVISOR', NOW(), NOW()),
  ('c0000000-0000-4000-8000-000000000004', 'Sarah Okafor',    'sarah.okafor@cleantrack.test',    '$2b$12$xFWzX6q0Ty54pWXNtNb0iuK4arhZ8PugrnQMhFrT3OaD3l7Wf5IVq', 'QA',         NOW(), NOW()),
  ('c0000000-0000-4000-8000-000000000005', 'Rahul Deshpande', 'rahul.deshpande@cleantrack.test', '$2b$12$xFWzX6q0Ty54pWXNtNb0iuK4arhZ8PugrnQMhFrT3OaD3l7Wf5IVq', 'OPERATOR',   NOW(), NOW()),
  ('c0000000-0000-4000-8000-000000000006', 'Elena Rossi',     'elena.rossi@cleantrack.test',     '$2b$12$xFWzX6q0Ty54pWXNtNb0iuK4arhZ8PugrnQMhFrT3OaD3l7Wf5IVq', 'SUPERVISOR', NOW(), NOW())
ON CONFLICT (email) DO NOTHING;

-- Link the audit rows written by V2003 to the accounts just created.
--
-- Matching on name is only defensible because this is a closed fixture where
-- the names are known to be unique — it is a backfill, not a pattern. Everything
-- the application writes from here on sets `changed_by_id` directly.
UPDATE audit_logs a
SET changed_by_id = u.id
FROM users u
WHERE a.changed_by = u.name
  AND a.changed_by_id IS NULL;

-- The demo data should be fully attributed. If a name in the audit trail has no
-- matching account, the two seed files have drifted apart and the fixture is
-- misleading — fail rather than leave it half-linked.
DO $$
DECLARE
  orphaned INT;
BEGIN
  SELECT count(*) INTO orphaned FROM audit_logs WHERE changed_by_id IS NULL;
  IF orphaned > 0 THEN
    RAISE EXCEPTION
      '% seeded audit rows have no matching user account — V2003 and V2004 have drifted apart',
      orphaned;
  END IF;
END $$;
