import "reflect-metadata";
import express, { type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { appConfig } from "./config/app";
import database from "./config/database";
import routes from "./routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

const app = express();

// This origin serves JSON only — no HTML, no inline scripts — so helmet's
// defaults apply cleanly.
app.use(helmet());

// Only the configured front-end origin may call the API from a browser.
//
// `credentials: true` is required for the session cookie to be sent on
// cross-origin requests. In both the dev and container setups the front-end
// proxies /api on its own origin, so this path is a fallback for anyone
// pointing a browser straight at the API — which is also why the origin is an
// explicit value rather than a reflected wildcard: `*` is incompatible with
// credentialed requests, and reflecting the caller's origin would defeat CORS.
app.use(
  cors({
    origin: appConfig.webOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  }),
);

// Bodies here are small forms; a low cap removes a trivial DoS vector.
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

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
