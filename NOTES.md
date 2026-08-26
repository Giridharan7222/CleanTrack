# NOTES

Decisions, trade-offs, and what I left out. Written to be honest rather than flattering — the assignment asks for judgement, and judgement is mostly about what you decide _not_ to do.

---

## Key decisions

### Why Sequelize rather than Prisma

Both were viable. I chose Sequelize with `sequelize-typescript` for two reasons.

The first is transaction ergonomics for this specific problem. The audit requirement is fundamentally "these two writes commit together, and the second depends on reading the first under a lock". Sequelize's `database.transaction(async (t) => …)` with an explicit `{ transaction: t, lock: t.LOCK.UPDATE }` on the read makes that boundary visible at every call site — you can see, in the service, exactly which statements are inside the transaction and which row is locked.

The second is that decoupling migrations from the ORM (see below) is more natural in Sequelize, where the models describe an existing schema rather than defining it.

The cost is real and worth naming: Prisma's generated types are stronger than Sequelize's. I had to declare attribute and creation-attribute interfaces per model to get `create()` properly typed, which Prisma would have given me for free.

### Why Flyway SQL migrations rather than ORM-owned migrations

The schema is the most durable artefact in a compliance system, so I wanted it to be plain, reviewable SQL that outlives whatever ORM the application happens to use — and that a DBA can read without knowing TypeScript.

Concretely this bought:

- `ON DELETE RESTRICT`, `CHECK (changes <> '{}'::jsonb)`, and partial-order indexes with `DESC` and a tiebreaker column, all expressed directly.
- The integration tests apply the _same_ migrations as development, so they test the real schema rather than one `sequelize.sync()` invented. A column default or constraint that only exists in production is a class of bug this removes entirely.
- `V1005` demonstrates the workflow honestly: I got the sort order wrong, and fixing it is an additive migration rather than an edit to an already-applied file.

The cost is no automatic drift detection between models and schema. A mismatch surfaces as a runtime error rather than a compile error. For a schema this size the trade is clearly worth it; on a large team I would add a CI check comparing the two.

### Why PostgreSQL

Required by the brief, but it is also the right answer: JSONB gives a queryable field-level diff without a schema migration per audited field, real enum types, and transactional DDL. The audit table would work in any relational database; the `changes` column is materially nicer in Postgres.

### Why JSONB for `changes`

The alternative is a normalised `audit_log_field_changes` table with one row per changed field.

JSONB wins here because:

1. **One row per event keeps who/when/what atomically consistent.** There is no state where an event exists but three of its five field changes are missing.
2. **The data is always read as a whole.** The UI renders an entire event; nothing ever asks for "just the method change of event 47". The join a normalised table would buy has no reader.
3. **It still queries.** `changes -> 'status'` is indexable if "every status change in August" ever becomes a real requirement.

The cost is that field names live in data rather than in the schema, so a rename would need a data migration and nothing stops a bad writer inserting arbitrary keys. That is exactly why `calculateAuditDiff` writes them from a single typed allowlist, and why the database rejects an empty `changes` object.

### Why the audit diff is a pure function

`calculateAuditDiff(before, after)` imports no model, touches no database, and is synchronous. That is deliberate: it is the single most important behaviour in the system, and making it pure means all 33 of its rules can be verified in milliseconds with no infrastructure. Both the create and update paths call it. There is no second definition of what "changed" means.

The one subtlety worth highlighting, because it is easy to get wrong: **`undefined` and `null` in the patch mean different things.** A field absent from a `PUT` body means "leave it alone"; a field explicitly `null` means "clear it". The check is on the raw value _before_ normalisation, precisely because normalisation collapses the two. Conflating them either loses real edits or fabricates fake ones — and both corrupt the record.

### Why a no-op update writes nothing

Saving a form without editing anything is a routine user action. Recording it would add audit entries that assert a change occurred while listing no fields.

To an auditor, that is worse than no entry at all: it implies activity that never happened. So an update whose diff is empty returns `200` with the unchanged record, writes no audit row, and does not bump `updated_at`. This is the behaviour I would most want someone to push back on in review, because it is a deliberate choice rather than an obvious one — an argument exists that "user pressed save" is itself an event worth recording. If that were the requirement, I would record it as a distinct action type rather than as a change entry with no changes.

### Why the row is locked on update

`findByIdForUpdate` takes `SELECT … FOR UPDATE`. Without it, two concurrent edits both read the same "before" state and each compute a diff against it, so one of them records a transition that never happened (`CIP → Manual` when the value was already `Manual`). The lock serialises on the row, so the second edit diffs against the first's result. This costs nothing at this scale and makes the trail correct under concurrency rather than merely usually correct.

### Why service/repository separation

With three entities this is arguably one layer more than strictly necessary, and I considered collapsing it. I kept it for one concrete reason: it is what lets every repository write _require_ a `Transaction` parameter. There is no function in the data layer that can write outside a transaction, which is a structural guarantee rather than a convention someone has to remember. That is worth an extra file per entity in a system whose correctness depends on two writes never separating.

I did not add a separate DTO/mapper layer — `toView()` lives in the service, which is enough at this size.

### Why both: offset for the lists, keyset for the audit trail

The brief offers keyset as a stretch goal, phrased as "instead of offset". I did not read that as all-or-nothing, because the two endpoints want genuinely different things.

**The lists keep offset.** They render "Page 2 of 5" and "21–40 of 47", and let you jump straight to page 4 or change the rows-per-page. A total count and random access are exactly what keyset trades away, so adopting it there would mean removing working UI to satisfy a technique. The datasets are also bounded: one machine accumulates hundreds to low thousands of cleaning records over its service life, and every query is filtered to a single `equipment_id` with a 100-row cap. Offset's real weakness is deep pagination — `OFFSET 100000` makes Postgres walk and discard 100,000 index entries — and that is a problem for an unbounded global feed, not a per-machine log.

**The audit trail uses keyset**, because it is the opposite case in every respect. It is append-only, always read newest-first, and read by scrolling rather than by page number — so there is nothing to give up. `GET /api/cleaning-records/:id/audit` takes `?cursor=&limit=` and returns `{ data, cursor: { limit, hasMore, nextCursor } }`. No `total`, deliberately: knowing how many rows exist means counting them, which is the work keyset exists to avoid, and `hasMore` answers the only question a "load older entries" button actually asks. The drawer therefore says "4 entries so far" rather than "4 of 12".

**The detail that makes it actually work.** The cursor predicate is a row-value comparison:

```sql
WHERE (changed_at, id) < (:ts, :id)
```

not the more familiar `changed_at < ts OR (changed_at = ts AND id < id)`. The two are logically identical and I wrote the OR form first — then checked the plan against `idx_audit_logs_record_changed (cleaning_record_id, changed_at DESC, id DESC)`:

```
row-value → Index Cond: (cleaning_record_id = … AND ROW(changed_at, id) < ROW(…))
OR form   → Index Cond: (cleaning_record_id = …)
            Filter:     (changed_at < … OR (changed_at = … AND id < …))
```

With the OR form the cursor is only a _filter_: Postgres walks the record's entries from the newest and discards them until it passes the cursor. That is the offset problem wearing a different hat — the exact thing keyset is supposed to fix. The row-value form puts the cursor in the index condition, so the database seeks straight to the position.

Worth stating honestly: on the seeded dataset (114 audit rows) the planner picks a bitmap scan and a sort either way, because at that size it makes no difference. The plans above come from forcing an index scan. What is size-independent is that the row-value predicate is _index-usable_ and the OR form is not — which is what decides the behaviour once a record has a long history.

Sequelize has no operator for row-value comparison, so that clause is a `literal` with the values passed through `replacements`. That escapes and substitutes rather than concatenating caller input, so a hand-crafted cursor cannot inject SQL — though it is Sequelize's client-side escaping, not a server-side bind parameter.

**Two smaller decisions:**

- Cursors are base64url-encoded JSON, not a raw `timestamp,id` pair. Opacity is the point: a client that can read a cursor starts constructing them, and the sort key becomes part of the public contract. It is not a security measure and nothing in it is secret.
- A malformed cursor returns the first page rather than a 422. The likely causes are a stale link or a truncated URL, and an error the reader cannot act on is worse than simply starting again.

**What offset still gave the audit endpoint** that keyset does not: nothing the UI used. It previously reported a total the drawer displayed, which is the one visible regression, and the "N so far" phrasing is the honest replacement.

Finally, the tiebreaker matters in both schemes and is worth calling out separately: every `ORDER BY` in this codebase ends with `id`. Rows sharing a timestamp otherwise order arbitrarily between two queries, which is how a row appears twice or vanishes while paging. That bug is subtle, real, and independent of which pagination strategy you choose.

### Why seeding lives in Flyway rather than in the application

Demo data is a second Flyway track (`db/migrations/seeder/V2xxx__*.sql`) with its own history table, applied after the schema track by the same `run-migrations.sh`. That mirrors the migration layout used elsewhere in our codebase, and it buys real things: seeding needs no Node toolchain, `docker compose up` produces a populated database with nothing extra to run, and Flyway's history means bringing the stack up twice does not re-seed.

**The cost is worth stating plainly, because it is a genuine loss.** An earlier version wrote the seed through the service layer, so the demo's audit history was produced by `calculateAuditDiff` itself. Now `V2003__seed_audit_history.sql` reproduces that logic in SQL. Two consequences:

1. **The seeded audit rows demonstrate the format, not the engine.** They no longer prove the diff logic works. The unit and integration tests are what prove it — which was always true, but the seed used to be a second, independent check and no longer is.
2. **There are two implementations of the audit shape.** If `AUDITED_FIELDS` gains a field, `V2003` must be updated to match or the seeded history quietly falls out of step with what the running application writes.

Two things reduce the blast radius. The `CREATED` entries are _derived_ from the cleaning records with `jsonb_build_object` rather than typed out, so they cannot drift from the rows they describe. And the `UPDATED` block reads each record's current value before writing the transition, raising an exception if a scripted edit would change nothing — the same rule the service enforces by writing no entry. That guard earned its place immediately: it caught two bad edits on the first run against a fresh database and rolled the whole migration back.

If I were choosing freely I would keep the seed in the application for the audit rows specifically, precisely because that is the feature under evaluation. Seeding structural data — the equipment list — belongs in Flyway either way.

### Why authentication looks like this

The brief lists auth as a stretch goal, framed as _"simple auth / 'current user' so `cleanedBy` and the audit 'who' are real"_. I read "simple" as the operative word and drew the line there: signup, login, logout, and a session. No password reset, email verification, refresh-token rotation, account lockout, or third-party providers.

**A JWT in an httpOnly cookie, not a token in `localStorage`.** A token in `localStorage` is readable by any script on the page, so a single XSS bug hands an attacker a session. An httpOnly cookie is not readable by script at all. The usual argument against cookies is CSRF, but both the dev server and the production nginx config proxy `/api` on the front-end's own origin, so the cookie is same-site — `SameSite=Lax` closes the cross-site form-post vector while still letting a link into the app keep you signed in.

**No refresh tokens.** They exist to keep access tokens short-lived while avoiding constant re-authentication. With a 12-hour session and no cross-service token passing, that machinery would add a rotation endpoint, a revocation store, and a race condition around concurrent refreshes, in exchange for nothing this application needs.

**The session is re-read from the database on every request**, rather than trusted from the token's claims. A token is a bearer credential valid until it expires; re-reading is what makes a deleted account stop working immediately instead of at expiry. It costs one indexed primary-key lookup.

**Two details in the login path are deliberate and easy to get wrong:**

- The failure message is identical for "no such account" and "wrong password". Distinguishing them turns the login form into a way to enumerate who has an account here.
- When no account matches, the password is still compared — against a pre-computed dummy hash. Without that, an unknown email would return in microseconds while a known one took the full bcrypt cost, and that timing difference leaks the same information the shared message was hiding.

**`audit_logs` keeps both `changed_by` (a name) and `changed_by_id` (a foreign key).** This looks like denormalisation and is intentional. An audit entry must read the same in five years as it did the day it was written: if someone's name is corrected, or their account is closed, the history should still show who made the change _at the time_. The id gives durable traceability; the name gives a stable human record. Only one of those properties is available if you keep just one column.

**What is not there, and matters:** there is no authorisation. Every signed-in user can do everything, including verifying a cleaning they logged themselves. Segregation of duties is the entire point of the `PENDING → VERIFIED` transition, so in a regulated deployment that is the first rule I would add — and the roles are already recorded, so it is a guard rather than a schema change.

There is also no rate limiting on login. That is a genuine gap rather than a scoping decision, and it is the other thing I would fix before this faced a network.

### Why deleting equipment is restricted rather than cascading

`DELETE /api/equipment/:id` succeeds only when the equipment has zero cleaning records. Otherwise it returns `409` telling the caller to set the status to `RETIRED`.

Equipment that has been cleaned carries a regulatory history. A cascading delete would destroy it; a nullable foreign key would orphan it. Neither is acceptable in a system whose entire purpose is traceability. Retirement is also what actually happens on a plant floor — a machine leaves service, it does not stop having been cleaned.

Both foreign keys are `ON DELETE RESTRICT`, so the database enforces this even if someone bypasses the API. The service check exists only so the caller gets an explanation instead of a constraint violation.

### Why native Postgres enums

`VARCHAR + CHECK` is the more flexible option, and it is what I would use for a set of values expected to grow. These lifecycles are two-state and stable, so I took the stronger constraint: the type system enforces the domain in Postgres, and the same tuple drives both the Sequelize column and the Zod schema, so a typo is a compile error.

The cost is that adding a value later needs an `ALTER TYPE` migration. For `ACTIVE/RETIRED` and `PENDING/VERIFIED`, that is a cost I am happy to pay.

### Why snake_case in the database and camelCase in the domain

SQL convention is snake_case; the TypeScript and JSON convention is camelCase. Sequelize's `field:` option bridges them per column.

This is not just aesthetics here. Audit field names are stored inside JSONB and rendered directly in the UI, so they must be the camelCase names the API uses — `cleanedBy`, not `cleaned_by`. Getting this boundary wrong would leak database naming into a user-facing regulatory document.

### Why validation is duplicated between client and server

The Zod schemas in `apps/web` mirror those in `apps/api`. That is deliberate duplication, not an oversight: the client copy gives immediate per-field feedback without a round trip, while the server remains the only authority. Where they drift, the server wins and the form renders the resulting `422` under the offending input.

I considered extracting them to a shared package. At two forms it would be more build machinery than it saves, and the integration tests are what actually keep the two ends honest.

### Why Material UI, with Tailwind alongside it

MUI supplies the components — table, dialog, drawer, form controls, chips, skeletons, snackbar — and Tailwind supplies utility classes for one-off layout. Both are in the stack rather than one replacing the other, which needs justifying because two styling systems in one small app is exactly the kind of thing worth questioning.

The clearest win is the dialog. What a dialog actually owes you — Escape to close, focus moved in on open and restored on close, focus trapped while open, the background inert, correct ARIA roles — was previously about sixty hand-written lines that had to be right. MUI's `Dialog` and `Drawer` bring that, tested, and `TextField` similarly owns the label/`aria-describedby`/`aria-invalid` wiring that otherwise has to be assembled per field and remembered on every screen.

**Three things had to be settled to make them coexist:**

1. **One reset, not two.** `index.css` imports Tailwind's `theme.css` and `utilities.css` but _not_ its preflight, because MUI's `<CssBaseline />` is already applying a reset. Two resets fight — Tailwind's would strip the heading sizes and list styles MUI's typography depends on — and which won would come down to stylesheet order.
2. **`StyledEngineProvider injectFirst`**, so MUI's emotion styles land ahead of the stylesheet and a Tailwind utility wins rather than losing an ordering tie.
3. **One palette, two expressions.** The colours live in `src/theme/index.ts` and are mirrored as Tailwind tokens in `index.css`, so `text-ink-muted` and `color: "text.secondary"` resolve to the same value. The theme file is the source of truth; the duplication is the price of the second system.

**MUI's defaults are built for consumer apps**, so most of `theme/index.ts` is spent pulling them back: 14px base instead of 16, ~36px controls instead of 48, flat surfaces with hairline borders instead of stacked elevation, no ripples, no uppercase buttons. Adopting a component library is not the same as adopting its look.

**Two deliberate departures from MUI:**

- **`TablePagination` is not used.** It is built around a rows-per-page selector and an offset the component owns, whereas here the page lives in the URL and the server decides the limit. Driving it would mean translating back and forth for no gain, so `Pagination` stays hand-written.
- **Selects render natively** (`slotProps={{ select: { native: true } }}`). React Hook Form's `register` works by attaching a ref to a real form control; MUI's default Select is a button plus a portalled listbox, so it needs a `Controller` wrapper to participate at all. A native control also gets the platform picker on a tablet, which is the likelier device on a plant floor. The cost is the styled menu, which buys nothing for lists of two or three options.

**`@mui/x-data-grid` is not used either.** Its value is client-side sorting, filtering and virtualisation; ours are all server-side with the state in the URL. It would be a large dependency to fight rather than use.

**The cost is size.** The bundle went from 402 kB to 1,034 kB raw (123 kB → 305 kB gzipped). Manual chunking splits MUI and React into separate vendor chunks so an application deploy does not invalidate them in the browser cache, but that reduces re-download, not first load. For an internal tool on a plant network that is an acceptable trade; for a public site it would need weighing properly.

---

## Trade-offs and things kept deliberately simple

- **Authentication is real but minimal.** See below. The scope line is drawn at "can this system tell who did something, truthfully" — which the audit trail depends on — rather than at "is this account system production-complete", which it is not.
- **No optimistic updates.** Mutations invalidate and refetch. For a compliance tool, showing a change as saved before the server has confirmed it is exactly the wrong bias.
- **No sorting controls on tables.** Adding them means either sorting client-side within a page (wrong, and misleading) or plumbing a validated `sort` parameter through to indexed columns. The latter is the right implementation, but the brief said not to over-build, and the fixed sorts are the ones these tables are actually read in.
- **Search is `ILIKE '%term%'`.** Correct and safe (parameterised by Sequelize), but it cannot use a B-tree index. At a few thousand pieces of equipment that is irrelevant; a trigram index or full-text search would be the fix if it were not.
- **The audit drawer shows only the first page of history.** With a count of the rest. The endpoint paginates fully — the UI just does not need infinite scroll to make its point.
- **Seeding is a Flyway `seeder` track, not an application script.** See below — it is a trade I would flag in review rather than one I would defend as obviously right.
- **Timestamps are formatted `26 Aug 2026, 10:00`**, never `08/26/2026`. In a document intended for regulatory review, a date a UK and a US reader parse differently is not acceptable.

---

## Three bugs worth mentioning

All three were found by driving the running app, not by reading the code — which is the argument for that step existing at all. The third is the interesting one.

**Sort order.** The cleaning log originally sorted by `created_at` — row insertion time. On screen that made the leading "Cleaned at" column appear unsorted, because a record entered late sat at the top regardless of when the cleaning happened. A cleaning log is a record of physical events, so it now sorts by `cleaned_at`. `V1005` replaces the two `created_at` indexes rather than keeping them alongside, since a dead index still costs write amplification on every insert.

**JSONB key order.** `calculateAuditDiff` iterates a constant, so its output has a deterministic key order. Postgres does not preserve it — JSONB normalises keys by length then alphabetically, so a change set written `cleanedBy, cleanedAt, method, notes, status` comes back `notes, method, status, cleanedAt, cleanedBy`. The audit panel was rendering that storage order, which reads as arbitrary. It now re-sorts into the canonical order on display.

**A phantom timestamp change.** Editing a record's _method_ produced an audit entry that also claimed `Cleaned at: 26 Aug 2026, 09:11 → 26 Aug 2026, 09:11`.

Nothing in the diff engine was wrong. An HTML `datetime-local` input holds minutes, so loading a stored `09:11:39.207Z`, rendering it into the control, and submitting it back untouched yields `09:11:00.000Z`. The seconds are silently discarded. That is a genuine value change at the data layer, and the audit trail recorded it faithfully — it simply looked identical to the user, because the display format is also minute-precision.

This is worth dwelling on, because it is the failure mode an audit system is most vulnerable to: not a missing entry, but a _true_ entry that misleads. Nobody reading that history could tell it apart from a real edit.

The fix is at the client, which is the layer that was wrong — the form now submits only fields the user actually edited (React Hook Form's `dirtyFields`), so an untouched control sends nothing, which the API already reads as "leave it alone". That the API's `undefined`-vs-`null` distinction was designed for exactly this is why the fix is three lines rather than a redesign. The equipment form does the same, so saving an unchanged form no longer bumps `updated_at` and reports a change in the list that never happened.

There is a tempting fix I deliberately did not take: making the server ignore sub-minute differences. That would have the server second-guessing the precision of data it was given, and would quietly discard real edits from any client that does hold seconds.

`CleaningRecordFormModal.test.tsx` covers it, because this is precisely the kind of bug that regresses silently.

---

## What I would do next, with more time

Roughly in the order I would tackle them:

1. **Authorisation, and rate limiting on login.** Authentication landed; neither of these did. The first authorisation rule I would add is that verifying a cleaning record requires a different person from the one who logged it — segregation of duties is the point of the `PENDING → VERIFIED` transition, and right now nothing enforces it. Login has no attempt throttling at all, which is the more urgent of the two.
2. **Restricted database roles.** The application role should have `INSERT` but not `UPDATE`/`DELETE` on `audit_logs`. Append-only is currently enforced by the application and by foreign keys; it should also be enforced by permissions.
3. **Audit equipment changes too.** The diff engine is generic enough; it needs a second audited-field allowlist and a polymorphic (or second) audit table.
4. **A shared types package** generated from the API — or an OpenAPI spec — so the front-end contract cannot drift silently.
5. **E2E tests.** I drove the app with a Playwright script while building it and verified the whole flow, but I did not commit it as a suite. It should be one, in CI.
6. **Observability.** Structured request logging with a correlation id, and a metric on audit writes — a sudden drop in audit entries per record write is precisely the alarm this system should have.
7. **CI.** Typecheck, lint, unit and integration tests on every push, with the Postgres service container.
8. **Optimistic concurrency on the edit form.** Two users editing the same record currently produce two sequential audit entries with the second overwriting the first. The audit trail records this correctly, but the second user should be told they are overwriting someone's change — a version column and a `409` on mismatch.
9. **Deployment**: Dockerfiles for both apps, a migration job that runs before the API starts, and health-check-gated rollout.

---

## Assumptions I made

Where the brief was ambiguous, I picked something and noted it:

- **`cleanedBy` and the audit "who" are different people.** `cleanedBy` is the operator who performed the cleaning; `changedBy` is whoever edited the record. The form defaults `cleanedBy` to the current user but lets it be changed, because supervisors log work performed by others.
- **A cleaning cannot be logged in the future.** Rejected with a `422`, with a minute of tolerance for clock skew between browser and server. Logging a cleaning that has not happened would corrupt the chronology.
- **Equipment codes are case-insensitive.** Uppercased on write, so `mix-001` and `MIX-001` cannot become two rows for one machine.
- **An empty notes string means no notes** and is stored as `null`, so the two ways a form can say "nothing here" do not appear as a change in the audit trail.
- **`totalPages` is 0 for an empty collection**, not 1. An empty collection has no pages, and reporting 1 makes a client believe there is something to fetch.
- **The API does not clamp bad pagination input.** `page=0` is a `422`. A client sending it has a bug, and silently serving page 1 hides it.
