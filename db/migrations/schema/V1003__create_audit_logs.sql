-- CleanTrack — the audit trail.
--
-- `changes` is JSONB holding only the fields that actually changed, shaped as
--   { "method": { "old": "CIP", "new": "Manual" }, ... }
--
-- Why JSONB rather than a normalised audit_log_fields table:
--   * one row per change event keeps "who/when/what" atomically consistent —
--     there is no partially written event;
--   * the audited field set is small and read as a whole (the UI always renders
--     an entire event), so the join a normalised table would buy us has no
--     reader;
--   * JSONB still indexes and queries if we later need "every change to status".
-- The cost is that field names live in data rather than schema, which is why
-- calculateAuditDiff() writes them from a single typed allowlist.
--
-- There is intentionally no UPDATE or DELETE path for this table anywhere in
-- the application: audit rows are append-only, and the FK is RESTRICT so a
-- cleaning record can never be deleted out from under its own history.

CREATE TYPE audit_action AS ENUM ('CREATED', 'UPDATED');

CREATE TABLE audit_logs (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cleaning_record_id UUID NOT NULL REFERENCES cleaning_records (id) ON DELETE RESTRICT,
    -- Who made the change. Free text today because there is no real user table;
    -- becomes a FK to users(id) when authentication lands. See NOTES.md.
    changed_by        VARCHAR(120) NOT NULL,
    changed_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    action            audit_action NOT NULL,
    changes           JSONB        NOT NULL,

    -- A CREATED event always lists every tracked field; an UPDATED event that
    -- changed nothing is never written at all. Either way an empty object is a
    -- bug, so the database refuses it.
    CONSTRAINT audit_logs_changes_not_empty CHECK (changes <> '{}'::jsonb)
);

COMMENT ON TABLE audit_logs IS 'Append-only field-level history for cleaning records.';
COMMENT ON COLUMN audit_logs.changes IS 'Only changed fields: { field: { old, new } }.';
