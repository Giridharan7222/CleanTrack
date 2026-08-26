import "reflect-metadata";
import express, { type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { appConfig } from "./config/app";
import database from "./config/database";
import routes from "./routes";
import { currentUser } from "./middleware/currentUser";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

const app = express();

// This origin serves JSON only — no HTML, no inline scripts — so helmet's
// defaults apply cleanly.
app.use(helmet());

// Only the configured front-end origin may call the API from a browser.
// `x-user-id` is allowed explicitly because it is not a CORS-safelisted header
// and carries the acting user (see middleware/currentUser.ts).
app.use(
  cors({
    origin: appConfig.webOrigin,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-user-id"],
  }),
);

// Bodies here are small forms; a low cap removes a trivial DoS vector.
app.use(express.json({ limit: "100kb" }));

app.use(currentUser);

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

/** Readiness reflects the database, since the API is useless without it. */
app.get("/ready", async (_req: Request, res: Response) => {
  try {
    await database.authenticate();
    res.status(200).json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "not_ready" });
  }
});

app.use("/api", routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
