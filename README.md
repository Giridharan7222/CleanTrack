# CleanTrack

**Equipment Cleaning & Audit Management**

Pharmaceutical manufacturing equipment must be cleaned between production runs, and every change to that record has to stay traceable for regulatory audit. CleanTrack is a small slice of that: an equipment cleaning log where every create and every edit writes a permanent, field-level `old → new` history of who changed what, and when.

---

## Run it

**One command, nothing to install but Docker:**

```bash
cp .env.example .env && docker compose up --build
```

Then open **http://localhost:8080** and sign in:

```
Email:    david.chen@cleantrack.test
Password: CleanTrack2026!
```

That builds and starts Postgres, applies the migrations, loads the demo data, and serves the API and the front-end behind nginx — in dependency order, so the app can never come up against an unmigrated database. First run takes a few minutes to build the images; afterwards it is seconds.

**Or run it locally with hot reload** (needs Node ≥ 20.19 as well):

```bash
cp .env.example .env
npm install
npm run db:up && npm run db:migrate    # Postgres in Docker, migrations + demo data
npm run dev                            # web on :5173, API on :4000
```

|                             | URL                       | Serves                             |
| --------------------------- | ------------------------- | ---------------------------------- |
| `docker compose up --build` | **http://localhost:8080** | The production build, behind nginx |
| `npm run dev`               | **http://localhost:5173** | Vite, with hot reload              |

Either way the API is on **:4000**, though you rarely call it directly — both front-ends proxy `/api` on their own origin, which is what keeps the session cookie same-site.

More detail in [Quick start](#quick-start), the other five accounts in [Demo accounts](#demo-accounts).

---

## Contents

- [Run it](#run-it)
- [Screenshots](#screenshots)
- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Demo accounts](#demo-accounts)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Running the app](#running-the-app)
- [Running the tests](#running-the-tests)
- [API reference](#api-reference)
- [The audit trail](#the-audit-trail)
- [Pagination](#pagination)
- [Design decisions](#design-decisions)
- [Known limitations](#known-limitations)

---

## Screenshots

### Sign in

Sessions are httpOnly cookies, and every change is attributed to the account that made it.

![Sign in](docs/screenshots/01-sign-in.png)

### Create an account

The password rule is a length floor, not a composition rule — length is what actually costs an attacker work. The role is recorded and displayed but does not restrict access yet, and the form says so rather than implying otherwise.

![Create an account](docs/screenshots/02-sign-up.png)

### Equipment list

Search, status filter, per-row cleaning-record counts, and server-side pagination with a rows-per-page selector. Filters live in the URL, so a filtered view is shareable.

![Equipment list](docs/screenshots/03-equipment-list.png)

### Add equipment

![Add equipment](docs/screenshots/04-add-equipment.png)

### Cleaning records

One machine's log, newest cleaning first, filtered by status and paginated in Postgres. `MIX-001` carries 26 records, so the page controls are live.

![Cleaning records](docs/screenshots/05-cleaning-records.png)

### Add a cleaning record

Defaults to the signed-in user and the current time — the common case is logging a cleaning you just performed — without preventing either from being changed.

![Add a cleaning record](docs/screenshots/06-add-cleaning-record.png)

### Audit trail

**The centrepiece.** Field-level `old → new` history for one record, keyset-paginated. Who, when, and exactly what changed, readable without decoding anything: field keys become sentence-case labels, enum values become words, timestamps are formatted unambiguously, and the stored JSONB never reaches the screen.

Note the shape of the history — a `CREATED` entry listing every field as _Empty →_ value, then one `UPDATED` entry per edit carrying **only** the fields that actually changed, each attributed to a different person.

![Audit trail](docs/screenshots/07-audit-trail.png)

### Validation

Per-field errors from the same rules the server enforces, with the user's input preserved rather than cleared.

![Form validation](docs/screenshots/08-form-validation.png)

## Overview

Three entities:

- **Equipment** — a machine that requires cleaning. `ACTIVE` or `RETIRED`.
- **CleaningRecord** — one logged cleaning of one machine. `PENDING` or `VERIFIED`.
- **AuditLog** — an append-only entry recording who changed a cleaning record, when, and exactly which fields changed.

The audit trail is the point of the product, so it is the part the design bends around: record writes and their audit entries share a transaction, the audited field set is a typed allowlist, and an edit that changes nothing writes nothing.

## Features

- Full CRUD for equipment, with search and status filtering.
- Create, edit and list cleaning records for a piece of equipment.
- Server-side offset pagination and status filtering on every list.
- A complete field-level audit trail, written transactionally on create and update.
- An audit history endpoint, and a UI panel that renders it as a readable timeline.
- Server-side validation with structured, per-field error responses.
- Sign-up and sign-in with bcrypt-hashed passwords and httpOnly cookie sessions, so the audit trail's _who_ is a verified identity rather than a client-supplied claim.

## Tech stack

| Layer    | Choice                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| Database | PostgreSQL 16, Flyway migrations                                                                                     |
| API      | Node 20, TypeScript 5.9, Express 5, Sequelize 6 (`sequelize-typescript`), Zod 4                                      |
| Web      | React 19, TypeScript, Vite 8, React Router 7, TanStack Query 5, React Hook Form + Zod, Material UI 9, Tailwind CSS 4 |
| Tests    | Jest + Supertest (API), Vitest + Testing Library (web)                                                               |
| Tooling  | npm workspaces, ESLint 10, Prettier 3, Docker Compose                                                                |

## Architecture

```
Route → Controller → Service → Repository → Sequelize → PostgreSQL
```

Each layer has one job:

- **Routes** wire paths to a validation schema and a controller.
- **Middleware** validates the request against Zod and replaces `req.body/params/query` with the parsed values, resolves the acting user, and translates every error into one envelope.
- **Controllers** read the (already validated) request, call a service, and send a response. No business logic.
- **Services** hold the domain rules and own transaction boundaries — including the audit write.
- **Repositories** contain the database access. Every write takes an explicit `Transaction`, so nothing can quietly commit outside one.

The audit diff itself is a pure function with no database import, which is what makes the most important behaviour in the system testable without any infrastructure.

## Project structure

```
db/                            PostgreSQL + Flyway
  docker-compose.yml           postgres (host port 5434) + migrator
  run-migrations.sh            applies the schema track, then the seeder track
  migrations/schema/           V1001…V1006 — structural DDL
  migrations/seeder/           V2001…V2005 — demo data

apps/api/
  src/
    config/                    env and the Sequelize instance
    models/                    User, Equipment, CleaningRecord, AuditLog
    validation/                Zod request schemas
    middleware/                authenticate, validate, errorHandler
    repositories/              database access
    services/                  business rules + transactions
    controllers/  routes/      HTTP layer
    utils/auditDiff.ts         the audit diff engine
    utils/pagination.ts        offset arithmetic
  tests/
    unit/                      audit diff, pagination (no database)
    integration/               auth, audit, pagination, equipment (real Postgres)

apps/web/
  src/
    components/ui/             MUI wrappers: form fields, status chip, dialog/drawer, states, toast
    theme/                     the MUI theme — palette, density, component defaults
    components/                AuditTimeline, Pagination, forms, drawer
    pages/  layouts/  router/
    hooks/                     TanStack Query hooks
    services/                  API client
    lib/                       formatting, labels, query keys
```

## Prerequisites

| To do this                      | You need                                       |
| ------------------------------- | ---------------------------------------------- |
| `docker compose up --build`     | **Docker Desktop**, running. Nothing else.     |
| `npm run dev`, or run the tests | Docker **and** **Node.js ≥ 20.19** (`node -v`) |

Postgres and the Flyway migrator are containers in both cases, so you never install Postgres, Flyway or a JVM yourself.

## Quick start

```bash
git clone <repo-url> && cd CleanTrack

cp .env.example .env      # defaults work as-is for local development
npm install

npm run db:up             # start PostgreSQL (host port 5434)
npm run db:migrate        # apply the schema migrations, then the demo data

npm run dev               # API on :4000, web on :5173
```

Open **http://localhost:5173** and sign in with one of the [demo accounts](#demo-accounts) below, or create your own from the sign-up page.

> **Which port?** `npm run dev` serves the app from Vite on **:5173**; `docker compose up` serves the production build from nginx on **:8080**. The API is on **:4000** either way, but you rarely hit it directly — both front-ends proxy `/api` on their own origin, which is what keeps the session cookie same-site.

The seed loads a small but plausible plant — 10 pieces of equipment, 104 cleaning records and 114 audit entries across 6 users. `MIX-001` carries 26 records so pagination is exercised on first load, `GRAN-002` carries none so the empty state is reachable, `COAT-001`'s top row has a four-entry history touched by four different people, and two units are `RETIRED` while keeping their history.

## Demo accounts

The seed creates six accounts, one per person the demo audit trail attributes work to. Every account uses the same password, `CleanTrack2026!`:

| Name            | Email                             | Password          | Role                  |
| --------------- | --------------------------------- | ----------------- | --------------------- |
| John Mathew     | `john.mathew@cleantrack.test`     | `CleanTrack2026!` | Cleaning Operator     |
| David Chen      | `david.chen@cleantrack.test`      | `CleanTrack2026!` | QA Verifier           |
| Priya Nair      | `priya.nair@cleantrack.test`      | `CleanTrack2026!` | Production Supervisor |
| Sarah Okafor    | `sarah.okafor@cleantrack.test`    | `CleanTrack2026!` | QA Verifier           |
| Rahul Deshpande | `rahul.deshpande@cleantrack.test` | `CleanTrack2026!` | Cleaning Operator     |
| Elena Rossi     | `elena.rossi@cleantrack.test`     | `CleanTrack2026!` | Production Supervisor |

Sign in as two different people and edit the same cleaning record to see the audit trail attribute each change to the account that made it — that attribution comes from the verified session, never from the request body.

> **These are fixture credentials for a local demo.** A shared password across six accounts is fine for that and unacceptable anywhere else. They are stated here rather than left to be discovered, and the hash lives in `db/migrations/seeder/V2004__seed_users.sql`; delete that migration for any real deployment.

Roles are recorded and displayed but do not restrict anything yet — see [Known limitations](#known-limitations).

## Environment variables

All configuration lives in a single `.env` at the repo root, shared by both apps. Copy `.env.example` and adjust only if a default clashes with something already running.

| Variable                              | Default                 | Purpose                                                                        |
| ------------------------------------- | ----------------------- | ------------------------------------------------------------------------------ |
| `POSTGRES_HOST`                       | `localhost`             | Database host                                                                  |
| `POSTGRES_PORT`                       | `5434`                  | Host port. Deliberately not 5432, so a locally installed Postgres is untouched |
| `POSTGRES_DB`                         | `cleantrack`            | Database name                                                                  |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` | `postgres` / `password` | Credentials (development only)                                                 |
| `DATABASE_URL`                        | _(unset)_               | A full connection string; takes precedence over the parts above                |
| `DATABASE_SSL`                        | `false`                 | Require SSL                                                                    |
| `DATABASE_LOGGING`                    | `false`                 | Log every generated SQL statement                                              |
| `DATABASE_POOL_MAX` / `_MIN`          | `10` / `0`              | Connection pool bounds                                                         |
| `NODE_ENV`                            | `development`           | Environment                                                                    |
| `PORT`                                | `4000`                  | API port                                                                       |
| `WEB_ORIGIN`                          | `http://localhost:5173` | The only origin CORS allows                                                    |
| `TEST_DATABASE_NAME`                  | `cleantrack_test`       | Integration-test database. **Must end in `_test`**                             |
| `VITE_API_BASE_URL`                   | `http://localhost:4000` | Proxy target for the dev server                                                |

`.env` is gitignored; `.env.example` is the committed template.

## Database setup

Schema changes are versioned SQL under `db/migrations/schema/`, applied by Flyway in a container.

```bash
npm run db:up        # start Postgres
npm run db:migrate   # apply both tracks: schema, then seed data
npm run db:down      # stop Postgres (data survives in a named volume)
npm run db:reset     # tear down including the volume, then migrate from empty
```

Migrations run in **two tracks**, each with its own Flyway history table, so the version series are independent — adding demo data never disturbs the schema history:

| Track  | Location                | History table                  | Contents                 |
| ------ | ----------------------- | ------------------------------ | ------------------------ |
| schema | `db/migrations/schema/` | `flyway_schema_history`        | `V1xxx` — structural DDL |
| seeder | `db/migrations/seeder/` | `flyway_schema_history_seeder` | `V2xxx` — demo data      |

Set `FLYWAY_SKIP_SEED=true` to apply the schema only. The integration-test bootstrap does exactly that, since those suites build their own fixtures.

Because Flyway records what it has applied, seeding happens once per database. To reload demo data, either `npm run db:reset` or add a new `V2xxx` file — the same pattern as any other migration.

Schema migrations applied so far:

| Version | Purpose                                                                   |
| ------- | ------------------------------------------------------------------------- |
| `V1001` | `equipment_status` enum, `equipment` table                                |
| `V1002` | `cleaning_status` enum, `cleaning_records` table                          |
| `V1003` | `audit_action` enum, `audit_logs` table with JSONB `changes`              |
| `V1004` | Indexes                                                                   |
| `V1005` | Re-index the cleaning log on `cleaned_at` instead of `created_at`         |
| `V1006` | `users` table, and `audit_logs.changed_by_id` linking entries to accounts |

Seed migrations:

| Version | Purpose                                                                |
| ------- | ---------------------------------------------------------------------- |
| `V2001` | 10 pieces of equipment, with fixed ids so later files can address them |
| `V2002` | 104 cleaning records, generated deterministically per machine          |
| `V2003` | 114 audit entries — a `CREATED` per record, plus ten scripted edits    |

`flyway clean` is disabled in `db/run-migrations.sh`. In a system whose purpose is an immutable audit trail, a command that drops every table should not be reachable.

## Running the app

```bash
npm run dev     # both, with colour-prefixed output
```

Or separately:

```bash
npm run dev -w @cleantrack/api    # http://localhost:4000
npm run dev -w @cleantrack/web    # http://localhost:5173
```

Production build:

```bash
npm run build       # tsc for the API, tsc + vite build for the web app
npm start -w @cleantrack/api
```

Other useful scripts:

```bash
npm run typecheck   # both workspaces, no emit
npm run lint        # ESLint across the repo
npm run format      # Prettier
```

The API exposes `GET /health` (process is up) and `GET /ready` (database is reachable).

### Everything in containers

If you would rather not install Node at all, the root `docker-compose.yml` runs the whole stack:

```bash
docker compose up --build          # postgres → migrations + seed → api → nginx + web
```

Open **http://localhost:8080**. nginx serves the built front-end and proxies `/api` to the API container, so the browser talks to a single origin.

Startup is ordered by health, not by guesswork: the API waits for the migrator to _complete successfully_, and the web container waits for the API's `/ready`. The app can never come up against an unmigrated database.

For day-to-day development prefer `npm run db:up && npm run dev`, which gives hot reload on both sides.

## Running the tests

```bash
npm test            # unit tests — no database needed
npm run test:int    # integration tests — needs Docker + `npm run db:up`
```

| Suite                        | Count | What it covers                                                                                                                                           |
| ---------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/tests/unit`        | 33    | The audit diff engine and pagination arithmetic. Pure functions, milliseconds, no infrastructure.                                                        |
| `apps/api/tests/integration` | 74    | Real Postgres via Supertest: authentication, audit behaviour, transaction rollback, pagination boundaries, validation and error codes.                   |
| `apps/web/src`               | 23    | The audit timeline's rendering rules, the pagination control, and — most importantly — that the edit form submits only fields the user actually changed. |

The integration suite creates a separate `cleantrack_test` database and applies the same Flyway migrations to it (schema track only — the suites build their own fixtures), so it tests the real schema rather than one an ORM invented. It refuses to run against any database whose name does not end in `_test`.

**Run one integration suite at a time.** Every test truncates the shared tables in `beforeEach`, so two concurrent `test:int` runs will wipe each other's data mid-test and fail in confusing ways. `--runInBand` serialises tests within a run, not across runs.

## API reference

Base path `/api`. Responses use three shapes and nothing else:

```jsonc
// single resource
{ "data": { ... } }

// list
{ "data": [ ... ], "pagination": { "page": 1, "limit": 20, "total": 47, "totalPages": 3 } }

// error
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request", "fields": { "page": "Page must be 1 or greater" } } }
```

### Equipment

| Method   | Path                 | Notes                                                                  |
| -------- | -------------------- | ---------------------------------------------------------------------- |
| `GET`    | `/api/equipment`     | `?page&limit&status&search`. Each row includes `cleaningRecordCount`.  |
| `POST`   | `/api/equipment`     | `{ name, code, status? }`. `code` is uppercased; duplicates are `409`. |
| `GET`    | `/api/equipment/:id` |                                                                        |
| `PUT`    | `/api/equipment/:id` | Partial. At least one field required.                                  |
| `DELETE` | `/api/equipment/:id` | `204`, or `409` if it has cleaning records — see below.                |

### Cleaning records

| Method | Path                                           | Notes                                                                                |
| ------ | ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET`  | `/api/equipment/:equipmentId/cleaning-records` | `?page&limit&status`. Ordered by `cleanedAt` descending.                             |
| `POST` | `/api/equipment/:equipmentId/cleaning-records` | `{ cleanedBy, cleanedAt, method, notes?, status? }`. Writes a `CREATED` audit entry. |
| `GET`  | `/api/cleaning-records/:id`                    |                                                                                      |
| `PUT`  | `/api/cleaning-records/:id`                    | Partial. Writes an `UPDATED` audit entry — only if something actually changed.       |

### Audit

| Method | Path                              | Notes                                                            |
| ------ | --------------------------------- | ---------------------------------------------------------------- |
| `GET`  | `/api/cleaning-records/:id/audit` | `?cursor&limit`. Newest first, **keyset-paginated** — see below. |

### Authentication

| Method | Path               | Notes                                                                    |
| ------ | ------------------ | ------------------------------------------------------------------------ |
| `POST` | `/api/auth/signup` | `{ name, email, password, role? }`. Creates the account and signs in.    |
| `POST` | `/api/auth/login`  | `{ email, password }`.                                                   |
| `POST` | `/api/auth/logout` | Clears the session. Safe to call without one.                            |
| `GET`  | `/api/auth/me`     | The signed-in user, or `null`. Never a 401 — "nobody" is a valid answer. |

The session is a JWT in an **httpOnly cookie**, so page script cannot read it and an XSS bug cannot exfiltrate it. Both the Vite dev server and the production nginx config proxy `/api` on the front-end's own origin, which is what makes a same-site cookie workable without CORS gymnastics.

**Every route outside `/api/auth` requires a session.** The guard is mounted once on the router rather than per-route, so a new endpoint is protected by default.

The audit trail's `changedBy` comes from the verified session and is never read from the request body — a client cannot attribute a change to someone else.

### Status codes

| Code                  | Meaning                                                          |
| --------------------- | ---------------------------------------------------------------- |
| `200` / `201` / `204` | Success                                                          |
| `400`                 | Malformed request (e.g. invalid JSON)                            |
| `404`                 | Resource or route not found                                      |
| `409`                 | Duplicate equipment code, or deleting equipment that has records |
| `422`                 | Validation failure — always with a `fields` map                  |
| `500`                 | Unexpected. Never includes a stack trace or SQL.                 |

### Try it

```bash
# Sign in, keeping the session cookie in a jar.
curl -s -c jar.txt -X POST localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"john.mathew@cleantrack.test","password":"CleanTrack2026!"}' | jq '.data'

EQ=$(curl -s -b jar.txt 'localhost:4000/api/equipment?search=MIX-001' | jq -r '.data[0].id')

REC=$(curl -s -b jar.txt -X POST localhost:4000/api/equipment/$EQ/cleaning-records \
  -H 'Content-Type: application/json' \
  -d '{"cleanedBy":"John Mathew","cleanedAt":"2026-08-26T08:00:00.000Z","method":"CIP","status":"PENDING"}' \
  | jq -r '.data.id')

# Sign in as someone else, then edit — the audit trail records the new actor.
curl -s -c jar.txt -X POST localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"david.chen@cleantrack.test","password":"CleanTrack2026!"}' > /dev/null

curl -s -b jar.txt -X PUT localhost:4000/api/cleaning-records/$REC \
  -H 'Content-Type: application/json' \
  -d '{"method":"Manual Scrub","status":"VERIFIED"}' > /dev/null

curl -s -b jar.txt localhost:4000/api/cleaning-records/$REC/audit | jq '.data'
```

## The audit trail

Every create and every update of a cleaning record writes an entry to `audit_logs` capturing **who**, **when**, and **which fields changed from what to what**.

`changes` is JSONB holding only the fields that actually changed:

```json
{
  "method": { "old": "CIP", "new": "Manual Scrub" },
  "status": { "old": "PENDING", "new": "VERIFIED" }
}
```

A creation is recorded as `null → value` for every tracked field, so the UI renders the first event with the same component as every later one:

```json
{
  "cleanedBy": { "old": null, "new": "John Mathew" },
  "method": { "old": null, "new": "CIP" },
  "status": { "old": null, "new": "PENDING" }
}
```

Five rules define the behaviour, each covered by a test:

1. **Only changed fields appear.** Submitting a whole form where one field differs records one field.
2. **A field absent from the payload is not a change; a field explicitly `null` is.** This is the difference between "I didn't touch the notes" and "I cleared the notes" — conflating them would either lose real edits or invent fake ones.
3. **An update that changes nothing writes nothing** — no audit entry, and no `updated_at` bump. An entry claiming a change while listing no fields is worse than useless to an auditor.
4. **The record and its audit entry commit together.** One transaction, with the row locked `FOR UPDATE` so concurrent edits cannot both diff against the same stale "before".
5. **Only whitelisted fields are audited.** `AUDITED_FIELDS` is an explicit allowlist, so internal columns can never leak into a permanent regulatory record.

The engine is one pure function — [`apps/api/src/utils/auditDiff.ts`](apps/api/src/utils/auditDiff.ts) — used by both the create and update paths. There is no second place that decides what "changed" means.

Audit rows are append-only by construction: the repository exports no update or delete, and both foreign keys are `ON DELETE RESTRICT`, so a cleaning record can never be deleted out from under its own history.

## Pagination

Two schemes, because the two kinds of endpoint want different things.

| Endpoint                            | Scheme              | Why                                                                                                                          |
| ----------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Equipment and cleaning-record lists | **Offset**          | The UI shows "Page 2 of 5" and jumps to page 4. Both need a total count and random access — exactly what keyset trades away. |
| Audit history                       | **Keyset (cursor)** | Append-only, always newest-first, read by scrolling. Nothing to give up, and paging deep costs the same as paging shallow.   |

### Keyset — the audit trail

```
GET /api/cleaning-records/:id/audit?limit=10
GET /api/cleaning-records/:id/audit?limit=10&cursor=eyJ0cyI6...
```

```json
{
  "data": [ ... ],
  "cursor": { "limit": 10, "hasMore": true, "nextCursor": "eyJ0cyI6..." }
}
```

There is deliberately no `total`: counting the rows is the work keyset exists to avoid, and `hasMore` answers the only question a "load older entries" button asks. Cursors are opaque base64url tokens; a malformed one returns the first page rather than an error, since the likely cause is a stale link.

The predicate is a **row-value comparison** — `(changed_at, id) < (:ts, :id)` — not `changed_at < ts OR (changed_at = ts AND id < id)`. The two are logically identical, but only the first is index-usable: with the OR form Postgres puts the cursor in `Filter` and walks the record's entries discarding rows until it passes it, which is the offset problem in disguise. [NOTES.md](NOTES.md) has the query plans.

### Offset — the lists

Offset pagination, executed in Postgres — `LIMIT`/`OFFSET` via `findAndCountAll`, which returns rows and total count in one round trip. Nothing fetches a full result set and slices it in Node or React.

```
GET /api/equipment/:equipmentId/cleaning-records?page=2&limit=10&status=VERIFIED
```

```json
{
  "data": [ ... ],
  "pagination": { "page": 2, "limit": 10, "total": 47, "totalPages": 5 }
}
```

Details that matter:

- `page ≥ 1`, `limit` between 1 and 100, default `page=1&limit=20`.
- **Invalid input is a `422`, not a silent clamp.** A client sending `page=0` has a bug and should hear about it.
- `totalPages` is `0` when there are no rows — an empty collection has no pages.
- A page past the end returns an empty array with honest metadata, rather than clamping to the last page.
- Every `ORDER BY` includes `id` as a tiebreaker. Without it, rows sharing a timestamp can be ordered differently between the query for page 1 and the query for page 2 — which is how a row appears twice, or not at all, while paging.
- The sort matches an index exactly, so paging is an index scan rather than a sort of the whole partition:

```
Limit
  ->  Index Scan using idx_cleaning_records_equipment_cleaned on cleaning_records
        Index Cond: (equipment_id = '…'::uuid)
```

## Design decisions

Full reasoning is in [NOTES.md](NOTES.md). In brief:

- **Sequelize + Flyway**, rather than an ORM that owns migrations — schema changes are reviewable SQL, and the tests run against the same migrations as production.
- **JSONB for `changes`** — one row per change event keeps who/when/what atomically consistent, and the audited field set is always read as a whole.
- **Native Postgres enums** over `VARCHAR + CHECK`, so an invalid status is impossible at the storage layer.
- **No cascading deletes anywhere.** Deleting equipment that has cleaning records returns `409` and directs the caller to retire it instead. Retirement is the real lifecycle operation; deletion would sever the audit chain.
- **Offset over keyset pagination** — the UI needs page numbers and totals, and a per-equipment cleaning log is bounded in practice.
- **snake_case in Postgres, camelCase in the domain** — audit field names are stored in JSONB and rendered directly, so they must be the names the API uses.

## Known limitations

Stated plainly, because the alternative is implying guarantees that do not exist:

- **Authentication is deliberately simple.** Signup, login, logout and a session cookie — no password reset, email verification, refresh-token rotation, account lockout, rate limiting on login attempts, or third-party providers. Each is real work that would change nothing about the audit behaviour under evaluation.
- **No authorisation.** Every signed-in user can do everything. Roles are recorded and displayed, but nothing enforces them — notably, the same person can log a cleaning and verify it, which a regulated deployment would forbid.
- **Equipment changes are not audited.** Only cleaning records are, as specified.
- **`audit_logs.changed_by` is a name snapshot**, kept alongside the `changed_by_id` foreign key rather than replaced by it. That is deliberate — an audit entry must read the same years later, so a later rename must not rewrite history — but it does mean the name is not normalised.
- **Audit history is append-only by convention and constraint, not by database permissions.** A superuser with direct database access could still alter it; a real regulated deployment would use restricted roles and likely write-once storage.
- **No rate limiting, no request logging, no tracing.**
- **Only the first page of audit history is shown in the UI drawer** (with a count of the rest). The endpoint paginates fully.
- **No E2E test suite.** The app was verified manually and via a Playwright script during development, but that is not committed.
