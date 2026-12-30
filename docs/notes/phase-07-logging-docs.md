# Phase 7 notes: logging, CORS, static files and API docs

## What was built
- Packages: `hapi-pino` 13, `@hapi/inert` 7, `@hapi/vision` 7, `hapi-swagger` 17.
- `src/plugins/logging.ts`: structured JSON logs.
- `src/plugins/files.ts`: static files and task attachments. `src/services/attachment-store.ts`: files on disk, details in memory.
- `src/plugins/docs.ts`: Swagger UI.
- CORS from `CORS_ORIGINS`.

## Routes
| Method and path | Auth |
| --- | --- |
| `POST`, `GET /api/projects/{projectId}/tasks/{taskId}/attachments` | JWT, project owner |
| `GET .../attachments/{attachmentId}` (download) | JWT, project owner |
| `GET /static/{path*}` (files in `public/`) | none |
| `GET /docs`, `/swagger.json` (not in production) | none |

## Known limitation
`hapi-swagger` 17 declares support for `joi` 17, and this project uses `joi` 18, so pnpm reports a peer warning. The spec and UI work with the schemas used here. Check `/swagger.json` after adding new kinds of Joi rules or upgrading either package.

## What to remember
- **Logging:** `request.log(tags, data)` and `server.log()` go to `hapi-pino`; a tag such as `error` sets the level. `request.logger` is the request's own logger. Every request line has `requestId`.
- **Secrets in logs:** authorization and cookie headers are redacted, query strings are dropped (the OAuth `code`), and errors are reduced to name, message and stack.
- **CORS** is a route setting (`routes.cors`), off unless origins are listed. hapi answers preflight requests itself, without auth.
- **Inert:** `handler: { directory: ... }` serves a folder; `h.file(path, { confine })` sends one file and refuses paths outside `confine`.
- **Uploads:** `payload: { output: 'stream', parse: true, multipart: ..., maxBytes }`. Over the limit is 413.
- Uploaded files are stored under a generated id, never the client's file name, and are always downloaded as `application/octet-stream`. File type and content are not checked.
- **Swagger** lists routes tagged `api` and reads their Joi schemas, `description` and `notes`.
- Attachment details are in memory: after a restart the files stay in `uploads/` but are no longer listed.

## Try it
```powershell
pnpm dev
```

Open `http://localhost:3000/docs`. Get a token from `POST /api/auth/login`, choose **Authorize**, and enter `Bearer <token>`.

```powershell
curl.exe -H "Authorization: Bearer $token" -F "file=@README.md" http://localhost:3000/api/projects/$projectId/tasks/$taskId/attachments
```

## Reading
- https://hapi.dev/tutorials/logging/
- https://hapi.dev/tutorials/servingfiles/
- https://github.com/hapijs/inert, https://github.com/hapi-swagger/hapi-swagger, https://github.com/hapijs/hapi-pino
