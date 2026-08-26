import app from "./app";
import database from "./config/database";
import { appConfig } from "./config/app";

/**
 * Verify the database is reachable before accepting traffic — starting an API
 * that will 500 on every request is worse than failing loudly at boot.
 */
async function start(): Promise<void> {
  // A shared default secret would let anyone forge a session token for any
  // deployment running this code. Refusing to boot is the only safe response.
  if (appConfig.isProduction && !process.env.JWT_SECRET) {
    console.error("[api] JWT_SECRET must be set in production. Refusing to start.");
    process.exit(1);
  }

  try {
    await database.authenticate();
    console.info(
      `[db] connected to ${appConfig.database.name} at ${appConfig.database.host}:${appConfig.database.port}`,
    );
  } catch (error) {
    console.error("[db] unable to connect:", (error as Error).message);
    console.error("     Is the database running? Try: npm run db:up");
    process.exit(1);
  }

  const server = app.listen(appConfig.port, () => {
    console.info(`[api] listening on http://localhost:${appConfig.port} (${appConfig.env})`);
  });

  // Finish in-flight requests and release the pool before exiting, so a restart
  // does not sever an open transaction mid-write.
  const shutdown = (signal: string) => {
    console.info(`[api] ${signal} received, shutting down`);
    server.close(() => {
      void database.close().finally(() => process.exit(0));
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

void start();
