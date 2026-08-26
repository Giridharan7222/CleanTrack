import database from "../../src/config/database";
import { appConfig } from "../../src/config/app";

/**
 * Per-suite database lifecycle: start every test from an empty schema, and
 * release the connection pool at the end so Jest can exit cleanly.
 */

beforeAll(async () => {
  // Second line of defence behind globalSetup's check. Cheap, and the cost of
  // being wrong here is wiping a developer's data.
  if (!appConfig.database.name.endsWith("_test")) {
    throw new Error(
      `Refusing to run integration tests against "${appConfig.database.name}" — the database name must end in "_test".`,
    );
  }

  await database.authenticate();
});

beforeEach(async () => {
  // Truncating rather than re-migrating keeps each test fast while guaranteeing
  // isolation. CASCADE is required because of the RESTRICT foreign keys.
  await database.query("TRUNCATE TABLE audit_logs, cleaning_records, equipment, users CASCADE");
});

afterAll(async () => {
  await database.close();
});
