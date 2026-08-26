-- CleanTrack — the cleaning log itself.
--
-- ON DELETE RESTRICT, deliberately: a cleaning record is a regulatory artefact.
-- Removing the equipment must never take its cleaning history with it. The API
-- enforces the same rule at a higher level (equipment holding records can only
-- be RETIRED, not deleted); this constraint is the backstop that holds even if
-- someone reaches the database directly.

CREATE TYPE cleaning_status AS ENUM ('PENDING', 'VERIFIED');

CREATE TABLE cleaning_records (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID NOT NULL REFERENCES equipment (id) ON DELETE RESTRICT,
    -- Who physically performed the cleaning. Distinct from audit_logs.changed_by,
    -- which records who edited the row.
    cleaned_by   VARCHAR(120) NOT NULL,
    cleaned_at   TIMESTAMPTZ  NOT NULL,
    method       VARCHAR(80)  NOT NULL,
    notes        TEXT,
    status       cleaning_status NOT NULL DEFAULT 'PENDING',
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT cleaning_records_cleaned_by_not_blank CHECK (length(btrim(cleaned_by)) > 0),
    CONSTRAINT cleaning_records_method_not_blank CHECK (length(btrim(method)) > 0)
);

COMMENT ON TABLE cleaning_records IS 'One logged cleaning of one piece of equipment.';
COMMENT ON COLUMN cleaning_records.cleaned_by IS 'Operator who performed the cleaning (not necessarily the editor).';
