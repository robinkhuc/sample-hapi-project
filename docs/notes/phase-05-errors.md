# Phase 5 notes: errors, lifecycle and request extensions

## What was built
- Package: `@hapi/boom` 10 (the version hapi itself uses).
- `src/lib/errors.ts`: domain errors (`NotFoundError`, `ConflictError`) and their HTTP mapping.
- `src/plugins/errors.ts`: one JSON error shape, set in `onPreResponse`.
- `src/plugins/request-id.ts`: an id per request, returned as `x-request-id`.
- `src/lib/pre.ts`: `loadProject` / `loadTask` `pre` methods, replacing repeated existence checks.
- New demo routes: `/api/examples/errors/{code}` and `/api/examples/lifecycle`.

## Error shape
```json
{ "statusCode": 404, "error": "Not Found", "message": "Project not found", "requestId": "..." }
```
Validation errors also have `validation: { source, keys }`.

## Behaviour changes since Phase 4
- "Not found" answers were `{ "error": "..." }`; they now use the shape above.
- Project names are unique (ignoring case): creating or renaming to a taken name returns 409.
- Every response has an `x-request-id` header.

## Request lifecycle (simplified order)
`onRequest` → route lookup → `onPreAuth` → authentication → payload parsing → `onCredentials` → authorization → `onPostAuth` → validation → `onPreHandler` → `pre` methods → handler → `onPostHandler` → response validation → `onPreResponse` → send → `onPostResponse`

- The authentication steps (including `onCredentials`) only run when a route has auth (Phase 6).
- An error at any step skips ahead to `onPreResponse`.

## What to remember
- `server.ext(point, method, { before, after, sandbox })`. Without `sandbox: 'plugin'` it applies to all routes. `before` / `after` take plugin names.
- `route.options.ext` adds extensions to one route (not `onRequest`).
- An extension returns `h.continue` to go on; returning something else replaces the response.
- `route.options.pre`: methods that run before the handler; `assign` puts the result in `request.pre`.
- A thrown Boom error sends its status and message (500 messages are hidden). A thrown plain `Error` is a 500.
- A Boom error keeps headers in `response.output.headers`; a normal response uses `response.header()`.
- `request.log(tags, data)` is per request; `server.log(tags, data)` is for the server.
- In development, `debug` prints thrown errors (tag `error`), including domain errors that become 404 or 409.

## Try it
```powershell
pnpm dev
```

```powershell
curl -i http://localhost:3000/api/examples/errors/409
```

## Reading
- https://hapi.dev/api/ (Request lifecycle, server.ext, route.options.pre)
- https://hapi.dev/module/boom/
