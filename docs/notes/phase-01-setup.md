# Phase 1 notes: setup and first server

## What was built
- `package.json` (ESM, `engines.node >= 24`, `packageManager` pnpm 12), `tsconfig.json` (NodeNext, strict).
- `src/server.ts`: `createServer()` builds the server and routes; `start()` listens and handles shutdown signals.
- `src/index.ts`: entry point.
- `GET /health` returns `{ "status": "ok" }`.

## What to remember
- `Hapi.server({ port, host })` creates the server; nothing listens until `server.start()`.
- A route is `{ method, path, handler }`. Returning a plain object from the handler sends JSON with status 200.
- `createServer()` is separate from `start()` so tests can use `server.inject()` with no open port. `server.initialize()` prepares the server for that.
- `server.stop({ timeout })` waits for in-flight requests before closing. We call it on `SIGINT` / `SIGTERM`.
- Unknown paths return 404 from hapi with no extra code.

## Try it
```powershell
pnpm dev
curl http://localhost:3000/health
```

## Reading
- https://hapi.dev/tutorials/gettingstarted/
- https://hapi.dev/api/ (Server)
