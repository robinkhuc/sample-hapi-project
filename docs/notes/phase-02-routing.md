# Phase 2 notes: routing

## What was built
- `src/routes/` with one file per resource: `health.ts`, `projects.ts`, `tasks.ts`, `examples.ts`, and `index.ts` that registers them all.
- `src/services/memory-store.ts`: temporary in-memory data (a `Map` per resource). Replaced by Prisma in Phase 8.
- `createServer()` creates one store per server and calls `registerRoutes(server, store)`.

## Routes
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | liveness |
| GET | `/projects?search=` | query parameter |
| POST | `/projects` | 201 + `Location` header |
| GET / PUT / DELETE | `/projects/{id}` | 404 when unknown, 204 on delete |
| GET / POST | `/projects/{projectId}/tasks` | nested resource |
| GET / PATCH / DELETE | `/projects/{projectId}/tasks/{taskId}` | PATCH changes only the fields sent |
| GET | `/examples/hello/{name?}` | optional parameter |
| GET | `/examples/files/{path*}` | wildcard parameter |
| POST | `/examples/echo` | shows the `request` object and `h` |

## What to remember
- `server.route({ method, path, handler, options })` is the whole routing API. One route = one method + one path.
- Path parameters: `{id}` required, `{id?}` optional (last segment only), `{path*}` wildcard (captures slashes).
- The handler gets `(request, h)`:
  - `request.params`, `request.query`, `request.payload`, `request.headers`, `request.method`, `request.path`, `request.info`.
  - `h.response(value)` builds a response; chain `.code()`, `.header()`, `.type()`.
  - A handler may simply `return` a value (object or array becomes JSON, status 200).
- `options.tags`, `description` and `notes` are documentation only. Swagger (Phase 7) will read them.
- hapi picks the most specific path when routes overlap; registering the same method + path twice throws at startup.
- A path with the wrong method returns 404 (not 405) in hapi.
- `server.route<{ Params: ...; Payload: ... }>()` gives typed `request` objects in TypeScript.
- Routes depend on the `MemoryStore` interface, not on how data is kept, so Phase 8 can swap the store.

## Known shortcuts (fixed later)
- Payload checks are hand-written and minimal: Joi in Phase 4.
- Errors are ad-hoc `{ error }` objects: unified Boom errors in Phase 5.
- Route groups are plain functions: plugins in Phase 3.

## Try it
```powershell
pnpm dev
```

```powershell
curl -X POST http://localhost:3000/projects -H "content-type: application/json" -d '{"name":"Alpha"}'
```

## Reading
- https://hapi.dev/tutorials/routing/
- https://hapi.dev/api/ (Route configuration, Request, Response toolkit)
