# Plan: Learn hapi by growing a sample project

- **Source:** this repo (`sample-hapi-project`), single app, starts empty
- **Created:** 2026-12-21
- **Plan status:** Draft
- **Reference:** https://hapi.dev/ (tutorials, API reference, module docs)

## 1. Goal

Walk through the core knowledge of hapi (Node.js server framework) in order. Each phase teaches one topic and adds one feature to this repo, so the repo grows from an empty folder into a deployable service.

The sample domain is a small **Task Tracker API**: users own projects, projects have tasks. It is simple enough to keep attention on hapi itself.

## 2. Decisions (confirmed by the dev)

| Topic | Decision |
| --- | --- |
| Language | TypeScript |
| Database | PostgreSQL + Prisma |
| Deployment | Docker + generic VPS / CI pipeline (no single cloud vendor) |
| Webhook | Both receiving (signed, idempotent) and sending (signed, with retries) |
| Runtime | Node.js 24 or newer (`engines` field in `package.json`) |
| Package manager | pnpm 12 or newer (pinned with the `packageManager` field; check with `pnpm -v` at setup) |
| Auth flavours | Basic, JWT, cookie session, and OAuth (`@hapi/bell`) |
| Test runner | Vitest (with the v8 coverage provider), used from Phase 12 |
| Local PostgreSQL | Existing Docker container `my-postgres`, `localhost:5433`, database `hapi_sample`, user `postgres` (password only in `.env`) |
| OAuth provider | Google |
| Project `CLAUDE.md` | Created in Phase 1, including the git policy below |
| Git account | The git user already configured for this repo (`user.name` / `user.email`); never changed by the agent |
| Branches | One branch per phase: `phase-NN-<slug>` (for example `phase-01-setup`), merged into `main` when the phase is Done |
| Commit format | `PHASE-<n>: type(scope): summary` (Conventional Commits after the phase prefix), for example `PHASE-6: feat(auth): add JWT strategy`; one commit per phase step, in English |
| Commit / push | The agent commits after the reviewer sets the phase to Done; push only when the dev asks; the dev merges into `main` on GitHub |

## 3. Open questions (answer before the phase that needs them)

All earlier questions are answered (see section 2). Remaining items to supply before the phase that needs them:

1. **PostgreSQL password and database existence** (Phase 8): the password goes only in the local `.env` (git-ignored), never in the repo or this plan. Whether the database `hapi_sample` already exists in the container is not known yet; creating it is a database write and needs the dev's confirmation.
2. **Google OAuth app** (Phase 6): the dev creates an OAuth client in Google Cloud Console (redirect URI `http://localhost:3000/auth/oauth/google/callback`, adjusted if the port changes) and puts the client id and secret in `.env`.
3. **Git remote:** `origin` is configured (GitHub). Pushes happen only when the dev asks.

## 4. Working rules for this plan

- Every phase ends with a small, runnable result and a short "what you learned" note in `docs/notes/phase-NN-<slug>.md` (written in English).
- Adding a package is the purpose of this learning project, so each phase lists its packages. The dev approves them when saying go for that phase; versions are pinned by the lockfile.
- Migrations (Prisma), seeds, docker and database writes always need the dev's confirmation first.
- Phase statuses follow: `Draft → Approved → In progress → Implemented → Tested → Done`. The dev sets Approved.
- Conventions come from the repo's own code once it exists. Phase 1 sets the first conventions.

## 5. Target structure (grows phase by phase)

```
sample-hapi-project/
├─ src/
│  ├─ server.ts            # createServer() / start()
│  ├─ index.ts             # entry point
│  ├─ config/              # env loading and validation
│  ├─ plugins/             # hapi plugins (auth, db, logging, swagger, cron...)
│  ├─ routes/              # one folder per resource (users, projects, tasks, webhooks)
│  ├─ validation/          # Joi schemas
│  ├─ services/            # business logic
│  ├─ jobs/                # cron jobs
│  └─ lib/                 # helpers (errors, crypto, http client)
├─ prisma/                 # schema (Phase 8)
├─ test/                   # tests (Phase 12)
├─ docs/                   # this plan and phase notes
├─ Dockerfile, docker-compose.yml, .github/workflows/  (Phase 13-14)
└─ CLAUDE.md
```

## 6. Phases

Each phase lists: **Learn** (hapi concepts), **Build** (what lands in the repo), **Check** (how you know it works), **Docs** (hapi.dev pages to read).

---

### Phase 1: Project setup and first server
**Status:** Done (merged into `main`)

- **Learn:** what hapi is (configuration-centric, plugin-based, no middleware chain); `Hapi.server()` options (`port`, `host`, `routes`); `server.start()` / `server.stop()`; graceful shutdown on `SIGINT`/`SIGTERM`; why `createServer()` is split from `start()` (testing with `server.inject`).
- **Build:**
  - `package.json`, `tsconfig.json`, dev script with a watcher, build and start scripts
  - `src/server.ts` exporting `createServer()`, `src/index.ts` calling `start()`
  - `GET /health` returning `{ status: "ok" }`
  - `package.json` with `engines.node >= 24` and the `packageManager` field for pnpm; `.npmrc` if needed; `pnpm-lock.yaml`
  - project `CLAUDE.md` containing: commands (install, dev, build, start, test, coverage), **git policy** (who commits/pushes, branch and commit format, git account), docs location, coverage threshold, environments (local only for now, PostgreSQL in the local Docker container), and a short glossary of hapi terms used in this repo
  - packages: `@hapi/hapi`, `typescript`, a TS runner/watcher (to be chosen, e.g. `tsx`), `@types/node`
- **Check:** `curl localhost:3000/health` returns 200; server stops cleanly on Ctrl+C.
- **Docs:** Getting started, Server API.

### Phase 2: Routing
**Status:** Done (merged into `main`)

- **Learn:** `server.route()`; method + path; path params (`{id}`, optional `{id?}`, wildcard `{p*}`); the `request` object (`params`, `query`, `payload`, `headers`, `info`); the response toolkit `h` (`h.response()`, `.code()`, `.header()`, `.type()`); route options (`tags`, `description`, `notes`); route-conflict rules and path specificity.
- **Build:** in-memory CRUD for `/projects` and `/projects/{id}/tasks` (array store, no DB yet), organised under `src/routes/`.
- **Check:** manual CRUD with `curl` or a REST client; 404 for unknown route.
- **Docs:** Routing tutorial, Route API.

### Phase 3: Plugins and server structure
**Status:** Done (merged into `main`). Note: business routes live under `/api`.

- **Learn:** the plugin model (`{ name, version, register }`); `server.register()`; plugin options; `server.decorate()` (request/toolkit/server); `server.app` vs `request.app`; `server.bind()`; route prefix via `routes: { prefix }`; plugin dependencies; why hapi prefers plugins over global middleware.
- **Build:** move the health route and the projects/tasks routes into plugins; add a `config` module that loads and validates environment variables (the validation itself is finished in Phase 4).
- **Check:** each plugin registers independently with its own prefix.
- **Docs:** Plugins tutorial, Plugin API.

### Phase 4: Validation with Joi
**Status:** Done (merged into `main`)

- **Learn:** `@hapi/joi`'s successor `joi`; `server.validator(Joi)`; `options.validate` for `params`, `query`, `payload`, `headers`; `failAction` (default, `log`, custom function); response validation (`options.response.schema`, `status`, `modify`, `sample`); custom Joi types, defaults and conversion; env var validation with the same schemas.
- **Build:** schemas under `src/validation/`; validate every route from Phase 2; response schemas strip private fields; env schema for `config`.
- **Check:** invalid payloads give 400 with a clear message; valid ones are converted (e.g. string → number).
- **Docs:** Validation tutorial, Route options → validate.

### Phase 5: Errors, lifecycle and request extensions
**Status:** Done (merged into `main`)

- **Learn:** the request lifecycle in order (`onRequest` → route lookup → `onPreAuth` → authentication → payload parsing → `onCredentials` → authorization → `onPostAuth` → validation → `onPreHandler` → handler → `onPostHandler` → `onPreResponse`); `server.ext()` (global and per-route); `route.options.pre` methods; `@hapi/boom` errors; shaping error responses in `onPreResponse`; `request.log` and `server.log`.
- **Build:** a unified error format via an `onPreResponse` extension; a `request-id` extension; domain errors mapped to Boom errors in `src/lib/`.
- **Check:** 400, 401, 403, 404, 409 and 500 all return the same JSON shape; the request id is in the response header.
- **Docs:** Lifecycle, Server extensions, Boom.

### Phase 6: Authentication and authorization
**Status:** Done (merged into `main`)

- **Learn:** schemes vs strategies (`server.auth.scheme`, `server.auth.strategy`, `server.auth.default`); `@hapi/basic`; `@hapi/jwt` (issue and verify tokens, expiry, refresh idea); `@hapi/cookie` sessions; route-level `auth` options (`mode`, `strategy`, `scope`); `request.auth.credentials`; scopes for role-based authorization; password hashing with Node's built-in `scrypt`.
- **Build:** `/auth/register`, `/auth/login`, `/auth/me`; JWT as the default strategy; basic auth on an admin-only route (admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`); `scope: ['admin']` example; ownership check (a user sees only their own projects).
- **Check:** no token → 401; wrong role → 403; expired token → 401.
- **Docs:** Authentication tutorial, `@hapi/jwt`, `@hapi/basic`, `@hapi/cookie`.
- **OAuth (in scope):** `@hapi/bell` strategy for one provider (Google, see section 3 item 2), combined with `@hapi/cookie` for the session; learn the redirect flow, `isSecure` for local development, state handling, and how an OAuth identity is linked to a local `User` (the link table is added in Phase 8).
- **Check (OAuth):** `/auth/oauth/{provider}` redirects to the provider, the callback creates or finds the user and sets a session; credentials never appear in logs.

### Phase 7: Logging, CORS, static files and API docs
**Status:** Implemented (type check and build pass; in-process checks of logs, CORS, uploads, static files and docs pass; not tried on a live server; reviewer not run)

- **Learn:** `hapi-pino` for structured logs (redact secrets, request id); route `cors` option; `@hapi/inert` (static files, file download); `@hapi/vision` (templates, optional); `hapi-swagger` for OpenAPI docs from Joi schemas; payload options (`maxBytes`, `multipart`, file upload with `output: 'stream'`).
- **Build:** logging plugin; CORS configuration from env; `/docs` Swagger UI; one file-upload endpoint (task attachment, stored on local disk for now).
- **Check:** logs are JSON with request ids; Swagger shows every route with its schema; uploads over the limit are rejected with 413.
- **Docs:** Logging tutorial, Inert, Vision.

### Phase 8: Database connection (PostgreSQL + Prisma)
**Status:** Draft

- **Learn:** Prisma schema, client generation; connection pooling and `DATABASE_URL`; registering the client as a plugin with `server.decorate('server', 'db', ...)`; closing the connection with `server.ext('onPostStop')`; mapping Prisma errors to Boom errors; transactions.
- **Build:** connect to the existing PostgreSQL container on local Docker (connection string in `.env`, documented in `.env.example`); models `User`, `Project`, `Task`, plus an `OAuthAccount` link for Phase 6; replace the in-memory stores with a service layer using Prisma; a seed script (optional).
- **Needs the dev's confirmation before:** starting PostgreSQL (docker or local), `prisma generate/migrate` commands, seeds. Migration files may be hand-written.
- **Check:** CRUD from Phases 2-6 works against the real database; data survives a restart.
- **Docs:** Prisma docs (external), hapi Plugins/decorations.

### Phase 9: Caching, rate limiting and security hardening
**Status:** Draft

- **Learn:** server caching (`server.cache`, `server.method` with `cache`); client caching headers (`route.options.cache`, ETag via `@hapi/inert`/manual); catbox policies; rate limiting (`hapi-rate-limit` or a custom `onPreAuth` extension); secure headers (`routes.security`, `hapi-dev-errors` is NOT for production); payload limits; input sanitising.
- **Build:** cache one expensive read (e.g. project statistics) with a server method; add rate limiting to `/auth/login`; enable security headers.
- **Check:** second call hits the cache (visible in logs); the 6th login attempt in a minute returns 429.
- **Docs:** Caching tutorial, Server methods.

### Phase 10: Webhooks (receive and send)
**Status:** Draft

- **Learn:**
  - **Receive:** raw-body access (`payload: { parse: false, output: 'data' }` or `request.payload` with `raw`); HMAC signature check with a timing-safe compare; timestamp tolerance against replay; idempotency by event id (table `WebhookEvent`); respond fast (202), process after.
  - **Send:** event model, signing outgoing payloads, delivery with timeout and retry/backoff, a delivery log table, subscriber management.
- **Build:** `POST /webhooks/incoming/{provider}` (a fake provider so it is testable locally); `Webhook subscription` CRUD; an outgoing dispatcher triggered when a task changes status; delivery log with attempts.
- **Check:** a valid signed call is accepted once; a replay or bad signature is rejected; a failing subscriber is retried and then marked failed. A local receiver (e.g. a tiny script or a second route) is used to see outgoing calls.
- **Docs:** Route payload options; webhook design is generic (HMAC, idempotency).
- **Needs the dev's confirmation:** new tables (migration), any call to an external URL.

### Phase 11: Background jobs and cron
**Status:** Draft

- **Learn:** hapi has no built-in scheduler; run jobs as a plugin that starts in `onPostStart` and stops in `onPreStop`; `node-cron` or `croner` for schedules; keeping jobs idempotent; avoiding double runs when the app has several instances (DB advisory lock or a "job run" table); a simple retry queue for webhook deliveries from Phase 10.
- **Build:** `src/jobs/` with (a) nightly cleanup of old webhook events, (b) hourly retry of failed webhook deliveries, (c) a daily "overdue tasks" summary written to the log; a plugin that registers and stops jobs cleanly.
- **Check:** jobs run on schedule (use a short interval in dev); a graceful shutdown does not leave a job half-running.
- **Docs:** Server events (`start`, `stop`), plugin lifecycle.

### Phase 12: Testing
**Status:** Draft

- **Learn:** `server.inject()` (no network port needed); testing plugins in isolation; auth in tests (a test token); using a test database; stubbing the clock and outgoing HTTP calls; coverage and the project's threshold.
- **Build:** tests for health, validation, auth, one service and the webhook signature check, plus the project's test and coverage scripts.
- **Tooling:** Vitest with `@vitest/coverage-v8`. Running tests that create or drop a database needs the dev's confirmation.
- **Check:** test and coverage commands pass; threshold taken from the project `CLAUDE.md`.

### Phase 13: Configuration, build and Docker
**Status:** Draft

- **Learn:** 12-factor config (env only, validated at start); production build (`tsc` output, `node dist/index.js`); multi-stage Dockerfile, non-root user, `.dockerignore`; `docker-compose.yml` with app + PostgreSQL; health check; handling `SIGTERM` for graceful shutdown; where migrations run in a deploy.
- **Build:** `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.env.example`.
- **Needs the dev's confirmation:** running docker builds and containers.
- **Check:** `docker compose up` brings up a working API; the container stops cleanly in seconds.

### Phase 14: CI/CD and deployment
**Status:** Draft

- **Learn:** pipeline stages (install with a frozen lockfile → type check → lint → test → build image → push → deploy); secrets handling; deploy to a generic VPS (pull image + `docker compose up -d`) with a reverse proxy (Nginx or Caddy) and HTTPS; zero-downtime idea; rollback; running the migration step; log and health monitoring basics.
- **Build:** a CI workflow file, a deploy script/runbook in `docs/runbooks/deploy.md`.
- **Open details (ask first):** CI system (GitHub Actions assumed only if the dev confirms), container registry, target server access. Nothing is deployed without the dev's explicit go.
- **Check:** a push to the main branch runs the pipeline; the runbook can be followed by a new person.

### Phase 15: Review and next steps
**Status:** Draft

- **Learn:** recap of the whole request lifecycle and plugin model; production checklist (security, logging, metrics, backups); where to go next (`@hapi/catbox` backends, `@hapi/nes` WebSockets, OpenTelemetry, load testing).
- **Build:** `docs/notes/summary.md` with a one-page cheat sheet built from the phase notes.

## 7. Phase overview

| # | Phase | Main hapi concept | Result in the repo |
| --- | --- | --- | --- |
| 1 | Setup | `Hapi.server`, start/stop | Running server + `/health` |
| 2 | Routing | `server.route`, `request`, `h` | In-memory CRUD |
| 3 | Plugins | `server.register`, decorate | Feature plugins + config |
| 4 | Validation | Joi, `failAction` | Validated routes |
| 5 | Lifecycle & errors | `server.ext`, Boom, `pre` | Unified errors, request id |
| 6 | Auth | schemes, strategies, scopes | Register/login, JWT, roles |
| 7 | Logging & docs | hapi-pino, Inert, Swagger | Logs, `/docs`, uploads |
| 8 | Database | plugin + Prisma | Real persistence |
| 9 | Caching & hardening | `server.method`, cache | Cache, rate limit, headers |
| 10 | Webhooks | raw payload, HMAC | Receive + send webhooks |
| 11 | Cron jobs | `onPostStart`/`onPreStop` | Scheduled jobs |
| 12 | Testing | `server.inject` | Test suite + coverage |
| 13 | Docker | config, graceful stop | Image + compose |
| 14 | CI/CD & deploy | pipeline, runbook | Automated deploy path |
| 15 | Review | recap | Cheat sheet |

## 8. Decisions for ADR

Candidates to record with doc-writer once the dev agrees:

- TypeScript with hapi's built-in types
- Prisma as the data layer, behind a service layer
- JWT as the default auth strategy
- In-process cron with a lock, instead of an external scheduler
- Docker + generic VPS as the deploy target

## 9. How to run this plan

1. Set Phase 1 to Approved (nothing else blocks it).
2. Say "go ahead with phase 1". The implementer builds it, the verifier runs the checks, the reviewer closes it.
3. Repeat per phase. Read the hapi.dev pages listed in each phase first; each phase's notes file records what you learned.
