# sample-hapi-project

Learning project: a hapi (Node.js server framework) API that grows phase by phase.
The roadmap is in `docs/2026-12-21-hapi-learning-roadmap.md`. Work one phase at a time.

## Stack
- Node.js >= 24, pnpm (pinned in `packageManager`), TypeScript (ESM, `module: NodeNext`)
- hapi 21 (`@hapi/hapi`). Use only APIs that exist in the installed version.
- Local imports in `src/` use the `.js` extension (NodeNext rule), e.g. `import { start } from './server.js'`.

## Commands
| Task | Command |
| --- | --- |
| Install (as pinned by the lockfile) | `pnpm install --frozen-lockfile` |
| Dev server with reload | `pnpm dev` |
| Type check | `pnpm typecheck` |
| Build | `pnpm build` |
| Run the build | `pnpm start` |
| Tests / coverage | Not set up yet (Vitest arrives in Phase 12) |

Environment variables: `NODE_ENV` (default `development`), `PORT` (default 3000), `HOST` (default `localhost`).
Auth variables (`JWT_*`, `COOKIE_PASSWORD`, `ADMIN_*`, `GOOGLE_*`) are listed in `.env.example`, as are `LOG_LEVEL`, `CORS_ORIGINS` and `UPLOAD_*`.
They are loaded from `.env` at startup (`src/config/`); see `.env.example`.

## Code layout
- `src/server.ts`: `createServer(config)` registers plugins; `start()` listens.
- `src/plugins/`: one hapi plugin per feature (`request-id`, `errors`, `health`, `app-store`, `auth`, `auth-routes`, `oauth`, `admin`, `projects`, `tasks`, `examples`, `logging`, `files`, `docs`).
- `src/lib/`: domain errors and shared `pre` methods. Throw domain or Boom errors; do not hand-build error bodies.
- `src/config/`: typed settings from environment variables (validated with Joi).
- Auth: every route needs a JWT by default; public routes set `auth: false`. Routes on a project must run `loadProject` (ownership).
- API routes carry the `api` tag so they appear in `/docs`. Never log credentials; see `src/plugins/logging.ts`.
- `src/validation/`: Joi schemas and the validation `failAction`.
- `src/services/`: data and business logic. Business routes live under the `/api` prefix; `/health` does not.

## Docs
- Plan and phase notes: `docs/` (English). Phase notes: `docs/notes/phase-NN-<slug>.md`.

## Git policy
- Git account: the user already configured for this repo (`user.name` / `user.email`). Never change git config.
- One branch per phase from `main`: `phase-NN-<slug>` (for example `phase-01-setup`).
- Commit format: `PHASE-<n>: type(scope): summary`, Conventional Commits after the phase prefix, in English (for example `PHASE-6: feat(auth): add JWT strategy`).
- Line endings: LF everywhere, enforced by `.gitattributes` (`* text=auto eol=lf`) and `.editorconfig`.
- The agent commits after the phase is reviewed. Pushing happens only when the developer asks.
- The developer merges into `main` on GitHub. `origin` is on GitHub.

## Environments
- Local only. PostgreSQL (from Phase 8): Docker container `my-postgres`, `localhost:5433`, database `hapi_sample`, user `postgres`. The password lives only in `.env` (git-ignored).
- No remote test environment (QAT/UAT) and no production.

## Safety rules for agents
- Never run migrations, seeds, docker commands or database writes without asking the developer.
- Never add or upgrade packages outside the phase that plans them.
- Coverage threshold: 80% on every changed file once coverage tooling exists (Phase 12).

## Glossary (hapi terms)
- **Server**: the object from `Hapi.server()`; owns routes, plugins and the lifecycle.
- **Route**: method + path + handler (+ options) added with `server.route()`.
- **Toolkit (`h`)**: helper passed to handlers for building responses.
- **Plugin**: a registered unit `{ name, register }`; the way hapi organises code (Phase 3).
- **Lifecycle**: the fixed order of steps each request goes through (Phase 5).
- **`server.inject()`**: calls a route in-process without a network port; used in tests.
