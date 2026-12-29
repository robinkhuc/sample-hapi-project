# Phase 6 notes: authentication and authorization

## What was built
- Packages: `@hapi/basic` 7, `@hapi/cookie` 12, `@hapi/jwt` 3, `@hapi/bell` 13 (and `@types/hapi__cookie`).
- `src/plugins/auth.ts`: schemes and strategies, the default strategy and the admin account.
- `src/plugins/auth-routes.ts`, `oauth.ts`, `admin.ts`: the routes.
- `src/services/user-store.ts`, `auth-service.ts`, `session-store.ts`: in-memory users, credential checks and server-side sessions.
- `src/lib/password.ts`: password hashing with Node's built-in `scrypt`.
- Projects belong to the user who creates them.

## Routes
| Method and path | Auth |
| --- | --- |
| `GET /health`, `/api/examples/*` | none |
| `POST /api/auth/register`, `/api/auth/login` | none |
| `GET /api/auth/me` | JWT or session cookie |
| `POST /api/auth/session` (sign in), `DELETE` (sign out) | none / cookie |
| `POST /api/auth/token` (cookie to JWT) | cookie |
| `/api/projects...` and tasks | JWT (the default) |
| `GET /api/admin/users` | basic auth + `admin` scope |
| `GET /auth/oauth/google`, `/auth/oauth/google/callback` | Google (only when configured) |

## What to remember
- A **scheme** is the method (`basic`, `jwt`, `cookie`, `bell`); a **strategy** is a named, configured use of it.
- `server.auth.default('jwt')` protects every route. Public routes say `auth: false`.
- `validate` returns `{ isValid, credentials }`; the handler reads `request.auth.credentials`.
- `access: { scope: ['admin'] }` compares with `credentials.scope`. Not signed in is 401; signed in without the scope is 403.
- `auth: { strategies: [...] }` tries several strategies. `mode: 'try'` runs the handler even when sign-in fails.
- Ownership is not a scope: `loadProject` checks the owner and answers 404, so other users' ids are not confirmed. Task routes run it before `loadTask`.
- A JWT is signed, not encrypted: anyone can read its payload. The cookie is encrypted.
- Sessions are server-side: the cookie holds only a session id, stored with its expiry in `server.cache`. Sign-out deletes it, so a copied cookie stops working. A cookie's own `ttl` only instructs the browser.
- `server.cache` uses memory by default (lost on restart, one instance only). A Redis provider (`@hapi/catbox-redis`) can replace it without changing the auth code.
- A JWT cannot be revoked here: it stays valid until it expires, even after sign-out.
- `verify.exp` only checks a claim that exists, so `validate` also requires one.
- Cookies use `isSecure` only in production (localhost is plain http) and `SameSite=Lax` so they survive the redirect back from Google.
- Google accounts are matched by Google's id. An email that already has a password account gets 409 instead of being linked.
- There are no refresh tokens: after the token expires, sign in again (or exchange the session cookie).
- Login rate limiting comes in Phase 9. Users are lost on restart until Phase 8.

## Configuration
See `.env.example`. `JWT_SECRET` and `COOKIE_PASSWORD` are required in production. `ADMIN_EMAIL` / `ADMIN_PASSWORD` create the admin. `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` turn on Google sign-in.

## Try it
```powershell
pnpm dev
```

```powershell
Invoke-RestMethod -Method Post http://localhost:3000/api/auth/register -ContentType application/json -Body '{"email":"me@example.test","password":"password-123","name":"Me"}'
```

```powershell
$token = (Invoke-RestMethod -Method Post http://localhost:3000/api/auth/login -ContentType application/json -Body '{"email":"me@example.test","password":"password-123"}').token
```

```powershell
Invoke-RestMethod http://localhost:3000/api/auth/me -Headers @{ Authorization = "Bearer $token" }
```

Google sign-in: create the OAuth client, set both values in `.env`, restart, then open `http://localhost:3000/auth/oauth/google` in a browser.

## Reading
- https://hapi.dev/tutorials/auth/
- https://hapi.dev/module/jwt/, https://hapi.dev/module/cookie/, https://hapi.dev/module/basic/, https://hapi.dev/module/bell/
