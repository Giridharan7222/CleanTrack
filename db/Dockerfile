# Pinned rather than :latest so a Flyway major bump can never silently change
# migration behaviour between two runs of the same commit.
FROM flyway/flyway:11-alpine

COPY run-migrations.sh /flyway/run-migrations.sh
COPY migrations /flyway/sql

USER root
RUN chmod +x /flyway/run-migrations.sh
USER flyway

ENTRYPOINT ["/flyway/run-migrations.sh"]
