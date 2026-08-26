import path from "node:path";
import dotenv from "dotenv";

// Env lives at the repo root so the API and the web app read one file.
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const env = process.env.NODE_ENV ?? "development";

/** Parse an integer env var, falling back when unset or malformed. */
function intFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function boolFromEnv(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value === "true" || value === "1";
}

/**
 * In tests we target a separate database on the same server. The `_test` suffix
 * is load-bearing — tests/setup/globalSetup.ts refuses to truncate anything
 * whose name does not end in it, so a misconfigured env can never wipe dev data.
 */
const databaseName =
  env === "test"
    ? (process.env.TEST_DATABASE_NAME ?? "cleantrack_test")
    : (process.env.POSTGRES_DB ?? "cleantrack");

export const appConfig = {
  env,
  isProduction: env === "production",
  isTest: env === "test",
  port: intFromEnv(process.env.PORT, 4000),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",

  auth: {
    /**
     * Signing secret for session tokens. There is no safe default: a hard-coded
     * fallback would ship a secret every deployment shares, so production must
     * set this explicitly and the server refuses to start otherwise (server.ts).
     */
    jwtSecret: process.env.JWT_SECRET ?? "cleantrack-development-secret-do-not-use-in-production",
    /**
     * Sessions last a working shift rather than indefinitely. Long enough that
     * an operator is not re-authenticating mid-task; short enough that an
     * unattended terminal stops being useful by the next one.
     */
    sessionTtlHours: intFromEnv(process.env.SESSION_TTL_HOURS, 12),
    /** bcrypt work factor. 12 is the current sensible default. */
    bcryptRounds: intFromEnv(process.env.BCRYPT_ROUNDS, 12),
  },

  database: {
    // A full URL wins when present (hosted Postgres); otherwise assemble from parts.
    // Ignored under NODE_ENV=test so a stray DATABASE_URL cannot point the suite
    // at the development database.
    url: env === "test" ? undefined : process.env.DATABASE_URL,
    host: process.env.POSTGRES_HOST ?? "localhost",
    port: intFromEnv(process.env.POSTGRES_PORT, 5434),
    name: databaseName,
    user: process.env.POSTGRES_USER ?? "postgres",
    password: process.env.POSTGRES_PASSWORD ?? "password",
    ssl: boolFromEnv(process.env.DATABASE_SSL, false),
    logging: boolFromEnv(process.env.DATABASE_LOGGING, false),
    pool: {
      max: intFromEnv(process.env.DATABASE_POOL_MAX, 10),
      min: intFromEnv(process.env.DATABASE_POOL_MIN, 0),
      acquire: 30000,
      idle: 10000,
    },
  },
} as const;

export type AppConfig = typeof appConfig;
