-- CleanTrack — equipment master data.
--
-- Enum types (rather than VARCHAR + CHECK) so the domain is enforced by the
-- type system on both sides: Postgres rejects an unknown value, and
-- sequelize-typescript maps the type straight onto a TS union. The trade-off is
-- that adding a value later needs an ALTER TYPE migration; with a fixed
-- two-state lifecycle that cost is acceptable and the constraint is worth more.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE equipment_status AS ENUM ('ACTIVE', 'RETIRED');

CREATE TABLE equipment (
    id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name       VARCHAR(120) NOT NULL,
    -- The plant-floor identifier operators actually use. Unique so a duplicate
    -- code surfaces as a 409 rather than silently splitting one machine's
    -- cleaning history across two rows.
    code       VARCHAR(40)  NOT NULL UNIQUE,
    status     equipment_status NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT equipment_name_not_blank CHECK (length(btrim(name)) > 0),
    CONSTRAINT equipment_code_not_blank CHECK (length(btrim(code)) > 0)
);

COMMENT ON TABLE equipment IS 'Manufacturing equipment that requires cleaning between production runs.';
