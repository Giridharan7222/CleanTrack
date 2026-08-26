-- CleanTrack — user accounts.
--
-- Replaces the fixed roster that previously lived in application config. The
-- audit trail's "who" is now a real authenticated identity rather than a header
-- the caller chose for themselves.

CREATE TYPE user_role AS ENUM ('OPERATOR', 'QA', 'SUPERVISOR');

CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name          VARCHAR(120) NOT NULL,
    -- Stored lower-cased by the application so one person cannot register twice
    -- with different capitalisation and end up as two identities in the trail.
    email         VARCHAR(160) NOT NULL UNIQUE,
    -- A bcrypt digest. Never selected by the default query path — see
    -- models/user.ts, which excludes it from the default scope.
    password_hash VARCHAR(100) NOT NULL,
    role          user_role    NOT NULL DEFAULT 'OPERATOR',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT users_name_not_blank CHECK (length(btrim(name)) > 0),
    CONSTRAINT users_email_lowercase CHECK (email = lower(email))
);

COMMENT ON TABLE users IS 'People who can sign in and whose actions the audit trail attributes.';

-- Link audit entries to the account that made the change.
--
-- `changed_by` (the name) is deliberately kept alongside this rather than
-- replaced by a join. An audit entry must read the same in five years as it did
-- the day it was written: if someone's name is later corrected, or their account
-- is closed, the history should still show who made the change *at the time*.
-- The id gives durable traceability; the name gives a stable human record.
--
-- Nullable because the rows written before authentication existed have no
-- account to point at. Everything the application writes from here on sets it.
ALTER TABLE audit_logs
    ADD COLUMN changed_by_id UUID REFERENCES users (id) ON DELETE RESTRICT;

CREATE INDEX idx_audit_logs_changed_by_id ON audit_logs (changed_by_id);

COMMENT ON COLUMN audit_logs.changed_by IS 'Name of the actor as it stood when the change was made.';
COMMENT ON COLUMN audit_logs.changed_by_id IS 'Account that made the change; null for pre-authentication rows.';
