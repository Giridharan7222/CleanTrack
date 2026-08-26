import path from "node:path";
import { execFileSync } from "node:child_process";
import { Client } from "pg";
import dotenv from "dotenv";

/**
 * Runs once before the `db` test project.
 *
 *   1. Checks the dev Postgres container is reachable.
 *   2. Creates the `cleantrack_test` database if it does not exist.
 *   3. Applies the Flyway schema track to it — the same migrations that run
 *      against development and production, so the suite tests the real schema
 *      rather than one Sequelize invented via `sync()`.
 *
 * Requires Docker (for the Flyway image) and the Postgres container:
 *   npm run db:up
 */

const REPO_ROOT = path.resolve(__dirname, "../../../..");

dotenv.config({ path: path.join(REPO_ROOT, ".env") });

export default async function globalSetup(): Promise<void> {
  process.env.NODE_ENV = "test";

  const host = process.env.POSTGRES_HOST ?? "localhost";
  const port = Number(process.env.POSTGRES_PORT ?? 5434);
  const user = process.env.POSTGRES_USER ?? "postgres";
  const password = process.env.POSTGRES_PASSWORD ?? "password";
  const dbName = process.env.TEST_DATABASE_NAME ?? "cleantrack_test";

  // A misconfigured env must never let the suite truncate the development
  // database. The suffix is checked here and again before every truncate.
  if (!dbName.endsWith("_test")) {
    throw new Error(`Test database name must end in "_test" (got "${dbName}")`);
  }

  const admin = new Client({ host, port, user, password, database: "postgres" });

  try {
    await admin.connect();
  } catch (error) {
    // `cause` keeps the driver's original error attached for debugging while the
    // message tells the developer the one thing they can act on.
    throw new Error(`Cannot reach Postgres at ${host}:${port}. Start it with: npm run db:up`, {
      cause: error,
    });
  }

  const existing = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (existing.rowCount === 0) {
    // Identifier, not a value — cannot be parameterised. Safe because the name
    // is validated above and comes from our own env, not from a request.
    await admin.query(`CREATE DATABASE "${dbName}"`);
    console.info(`[testdb] created ${dbName}`);
  }
  await admin.end();

  console.info(`[testdb] migrating ${dbName}`);
  // The Flyway container joins the compose network and reaches Postgres by its
  // service name. `--network host` is not a reliable option on Docker Desktop
  // for macOS, so the published host port is not usable from inside a container.
  execFileSync(
    "docker",
    [
      "run",
      "--rm",
      "--network",
      process.env.DB_NETWORK ?? "cleantrack-net",
      "-v",
      `${path.join(REPO_ROOT, "db/migrations")}:/flyway/sql`,
      "flyway/flyway:11-alpine",
      `-url=jdbc:postgresql://postgres:5432/${dbName}`,
      `-user=${user}`,
      `-password=${password}`,
      // Schema track only. The seeder track (db/migrations/seeder) is demo
      // data; these suites truncate before every test and build their own
      // fixtures, so seeding would be wasted work and a source of surprise.
      "-locations=filesystem:/flyway/sql/schema",
      "-baselineOnMigrate=true",
      "-baselineVersion=0",
      "migrate",
    ],
    { stdio: "inherit" },
  );
}
