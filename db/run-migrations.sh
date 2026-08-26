#!/bin/sh
#
# Runs the Flyway schema track against the target database.
#
# Connection is taken from (in order of precedence):
#   FLYWAY_URL  →  DATABASE_URL  →  POSTGRES_HOST/PORT/DB
#
# Only the `schema` track exists. Demo data is loaded by the TypeScript seed
# script (apps/api/src/scripts/seed.ts), which writes through the real service
# layer so the seeded audit history is genuine rather than hand-written SQL.
set -eu

FLYWAY_SQL_ROOT="${FLYWAY_SQL_ROOT:-/flyway/sql}"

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
  -table="flyway_schema_history" \
  migrate

echo "Migrations complete."
