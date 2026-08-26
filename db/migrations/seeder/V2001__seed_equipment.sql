-- Seed CleanTrack equipment
-- Migration: V2001__seed_equipment.sql
--
-- A small but plausible plant: mixing, filling, packaging, granulation,
-- coating, blistering, washing and capsule filling.
--
-- The ids are fixed rather than generated so the later seeder files can refer
-- to a specific machine without a lookup, and so two developers running the
-- seed end up with identical data — which matters when comparing screenshots
-- or writing down "open MIX-001 and click the third row".
--
-- Two units are RETIRED and keep their cleaning history, which is the whole
-- point of retiring rather than deleting them.

INSERT INTO equipment (id, name, code, status, created_at, updated_at) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Mixing Machine A',       'MIX-001',  'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000002', 'Mixing Machine B',       'MIX-002',  'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000003', 'Filling Machine B',      'FILL-001', 'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000004', 'Filling Line C',         'FILL-002', 'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000005', 'Packaging Machine C',    'PACK-001', 'RETIRED', NOW(), NOW()),
  -- Deliberately left without cleaning records, so the empty state is
  -- reachable without deleting anything.
  ('a0000000-0000-4000-8000-000000000006', 'Fluid Bed Granulator D', 'GRAN-002', 'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000007', 'Tablet Coater E',        'COAT-001', 'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000008', 'Blister Packer F',       'BLIS-001', 'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-000000000009', 'Vial Washer G',          'WASH-001', 'ACTIVE',  NOW(), NOW()),
  ('a0000000-0000-4000-8000-00000000000a', 'Capsule Filler H',       'CAPS-003', 'RETIRED', NOW(), NOW())
ON CONFLICT (code) DO NOTHING;
