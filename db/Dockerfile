# Pinned rather than :latest so a Flyway major bump can never silently change
# migration behaviour between two runs of the same commit.
FROM flyway/flyway:11-alpine

COPY run-migrations.sh /flyway/run-migrations.sh
COPY migrations /flyway/sql

# The alpine image already runs as root and defines no unprivileged user, so
# there is no USER to switch back to. This container exists for the seconds it
# takes to apply migrations and is then discarded.
RUN chmod +x /flyway/run-migrations.sh

ENTRYPOINT ["/flyway/run-migrations.sh"]
