#!/bin/sh
#
# Runs the Flyway migrations against the target database, in two tracks:
#
#   schema  — structural DDL (db/migrations/schema/V1xxx__*.sql)
#   seeder  — demo data      (db/migrations/seeder/V2xxx__*.sql)
#
# Each track keeps its own Flyway history table, so the two version series are
# independent: a new seeder file never disturbs the schema history, and a
# database can be migrated without being seeded.
#
# Connection is taken from (in order of precedence):
#   FLYWAY_URL  →  DATABASE_URL  →  POSTGRES_HOST/PORT/DB
#
# Set FLYWAY_SKIP_SEED=true to apply the schema track only — that is what the
# integration-test bootstrap does, since those suites build their own fixtures.
set -eu

FLYWAY_SQL_ROOT="${FLYWAY_SQL_ROOT:-/flyway/sql}"
FLYWAY_SCHEMA_TABLE="${FLYWAY_SCHEMA_TABLE:-flyway_schema_history}"
FLYWAY_SEED_TABLE="${FLYWAY_SEED_TABLE:-flyway_schema_history_seeder}"

if [ -n "${DATABASE_URL:-}" ] && [ -z "${FLYWAY_URL:-}" ]; then
  FLYWAY_URL="$DATABASE_URL"
fi

if [ -z "${FLYWAY_URL:-}" ] && [ -n "${POSTGRES_HOST:-}" ]; then
  FLYWAY_URL="jdbc:postgresql://${POSTGRES_HOST}:${POSTGRES_PORT:-5432}/${POSTGRES_DB}"
fi

if [ -z "${FLYWAY_URL:-}" ]; then
  echo "ERROR: set one of FLYWAY_URL, DATABASE_URL, or POSTGRES_HOST" >&2
  exit 1
fi

# cleanDisabled: `flyway clean` drops every table. In a system whose entire
# purpose is an immutable audit trail, that command should not be reachable.
ARGS="-url=$FLYWAY_URL -cleanDisabled=true -baselineOnMigrate=true -baselineVersion=0"

if [ -n "${FLYWAY_USER:-}" ]; then
  ARGS="$ARGS -user=$FLYWAY_USER"
fi
if [ -n "${FLYWAY_PASSWORD:-}" ]; then
  ARGS="$ARGS -password=$FLYWAY_PASSWORD"
fi

echo "Running schema migrations against ${FLYWAY_URL}"
flyway $ARGS \
  -locations="filesystem:${FLYWAY_SQL_ROOT}/schema" \
  -table="$FLYWAY_SCHEMA_TABLE" \
  migrate

if [ "${FLYWAY_SKIP_SEED:-false}" = "true" ]; then
  echo "Skipping seed migrations (FLYWAY_SKIP_SEED=true)."
  exit 0
fi

echo "Running seed migrations"
flyway $ARGS \
  -locations="filesystem:${FLYWAY_SQL_ROOT}/seeder" \
  -table="$FLYWAY_SEED_TABLE" \
  migrate

echo "Migrations complete."
