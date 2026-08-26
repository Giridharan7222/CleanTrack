/**
 * The test database is intentionally left in place between runs: recreating it
 * (and re-running Flyway) on every invocation would add seconds to each run for
 * no benefit, since setupAfterEnv truncates before each test anyway.
 *
 * Drop it manually if you ever need a clean slate:
 *   docker exec cleantrack-postgres dropdb -U postgres cleantrack_test
 */
export default async function globalTeardown(): Promise<void> {
  // Nothing to do — the Sequelize connection is closed by setupAfterEnv.
}
