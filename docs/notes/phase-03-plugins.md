# Phase 3 notes: plugins and server structure

## What was built
- `src/routes/` became `src/plugins/`. Each feature is now a hapi plugin: `health`, `app-store`, `projects`, `tasks`, `examples`.
- `src/plugins/store.ts` adds the data store to the server with `server.decorate('server', 'store', ...)`.
- `src/config/index.ts`: `loadDotEnv()` (Node's built-in `process.loadEnvFile`, no package) and `loadConfig()` returning a typed `AppConfig`.
- `createServer(config)` stores the config in `server.app.config` and registers the plugins.

## URL change (important)
Business routes now live under `/api`:

| Before (Phase 2) | Now |
| --- | --- |
| `/projects`, `/projects/{id}`, `/projects/{projectId}/tasks...` | `/api/projects`, `/api/projects/{id}`, `/api/projects/{projectId}/tasks...` |
| `/examples/...` | `/api/examples/...` |
| `/health` | `/health` (unchanged, kept outside the prefix) |

The `Location` header of POST responses uses `request.path`, so it includes the prefix automatically.
New route: `GET /api/examples/config` shows what is in `server.app`.

## What to remember
- A plugin is an object `{ name, version, register(server, options) }`. `register` may be async.
- `server.register(plugin, { routes: { prefix } })` puts a prefix in front of every route the plugin adds. The plugin does not need to know its prefix.
- `server.register({ plugin, options })` passes options to `register`. The `examples` plugin takes `{ greeting }`.
- `dependencies: ['app-store']` makes hapi fail at startup when that plugin is missing (`Plugin projects missing dependency app-store`).
- Two different ways to share things, each typed through a different interface in `declare module '@hapi/hapi'`:

  | | `server.store` | `server.app.config` |
  | --- | --- | --- |
  | How it is added | `server.decorate('server', 'store', value)` in `src/plugins/store.ts` | plain assignment `server.app.config = config` in `src/server.ts` |
  | What it is | a new property on the server object | a key inside `server.app`, a state object hapi already provides |
  | Interface to extend | `interface Server` | `interface ServerApplicationState` |

  - `server.decorate(type, name, value)`: `type` can be `'server'`, `'request'` or `'toolkit'` (also `'handler'`). Use it for things other code calls like a feature (a store, a service). hapi throws if the same name is decorated twice.
  - `server.app`: use it for plain shared data or settings (like the config). No registration step is needed.
  - `request.app` is the same idea but per request (used from Phase 5).
- `server.bind(context)` sets `this` for handlers registered by that plugin (use `function` handlers, not arrows).
- Why plugins instead of middleware: each plugin has its own name, options, prefix and dependencies, and can be tested alone.
- Config: environment variables already set in the shell win over `.env`. A missing `.env` is fine.

## Known shortcuts (fixed later)
- `loadConfig()` checks values by hand: Joi schema in Phase 4.
- Errors are still ad-hoc `{ error }` objects: Phase 5.

## Try it
```powershell
pnpm dev
```

```powershell
curl http://localhost:3000/api/projects
```

## Reading
- https://hapi.dev/tutorials/plugins/
- https://hapi.dev/api/ (server.register, server.decorate, server.bind)
