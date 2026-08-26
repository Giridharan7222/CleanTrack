/**
 * Two Jest projects:
 *
 *   unit — pure functions and mocked collaborators. No database, no containers,
 *          runs in milliseconds. This is the default `npm test`.
 *
 *   db   — real Postgres (the Docker container on port 5434) with the Flyway
 *          schema track applied to a separate `cleantrack_test` database.
 *          Run with `npm run test:int`.
 *
 * They are split because the audit-diff and pagination logic — the parts the
 * assignment cares most about — should be verifiable without any infrastructure,
 * while transaction and pagination *behaviour* is only meaningful against a real
 * database.
 */

/** @type {import('jest').Config} */
const base = {
  testEnvironment: "node",
  moduleFileExtensions: ["ts", "js", "json"],
  clearMocks: true,
  transform: {
    "^.+\\.ts$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.json" }],
  },
};

module.exports = {
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/server.ts",
    "!src/scripts/**",
    "!src/types/**",
    "!src/models/index.ts",
  ],
  projects: [
    {
      ...base,
      displayName: "unit",
      roots: ["<rootDir>/tests/unit"],
      testMatch: ["**/*.test.ts"],
    },
    {
      ...base,
      displayName: "db",
      roots: ["<rootDir>/tests/integration"],
      testMatch: ["**/*.test.ts"],
      globalSetup: "<rootDir>/tests/setup/globalSetup.ts",
      globalTeardown: "<rootDir>/tests/setup/globalTeardown.ts",
      setupFilesAfterEnv: ["<rootDir>/tests/setup/setupAfterEnv.ts"],
      testTimeout: 30000,
    },
  ],
};
