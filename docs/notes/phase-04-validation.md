# Phase 4 notes: validation with Joi

## What was built
- Package: `joi` 18.
- `src/validation/`: schemas for projects, tasks and examples, shared fields (`common.ts`) and `fail-action.ts`.
- Every `/api` business route validates its input; most also validate the response.
- `src/server.ts` sets the validation defaults for all routes (`routes.validate.failAction`, `options.abortEarly: false`).
- `loadConfig()` now validates the environment with a Joi schema.

## Behaviour changes since Phase 3
| Request | Before | Now |
| --- | --- | --- |
| Id that is not a UUID (`/api/projects/nope`) | 404 | 400 |
| Unknown field in body or query | ignored | 400 |
| `PATCH` with `{}` | 200, unchanged | 400 |
| Project list | all items | at most `limit` (default 50) |
| Name, title, description | not checked | trimmed; max 100 / 200 / 1000 characters |

## What to remember
- `options.validate` has four main inputs: `params`, `query`, `payload`, `headers` (also `state` for cookies). It runs before the handler.
- Validation also **converts**: `?limit=10` becomes a number, `"true"` becomes a boolean, strings are trimmed, defaults are filled in. The handler receives the converted value.
- Joi objects reject unknown keys. Use `.unknown(true)` for headers and environment variables.
- A body is optional to Joi unless the schema says `.required()`.
- `failAction`: `'error'` (default, generic message), `'log'` (log and continue with the raw value), `'ignore'`, or a function.
- Without our function, hapi answers only "Invalid request payload input". Ours returns Joi's message and `validation.keys`, except in production.
- Response validation: `response.schema` (success responses), `response.status[code]` (per status). Error responses are not validated unless listed. A mismatch is a **500**: it is a server bug.
- `response.modify: true` with `options: { stripUnknown: true }` removes private fields (see `/api/examples/user`).
- `response.sample: 0-100` validates only that percentage of responses, to save CPU in production. Not used here.
- `server.validator(Joi)` allows plain-object rules such as `{ n: Joi.number() }` (see the `examples` plugin).
- `Joi.extend()` creates custom types (`commaList`).

## Known shortcuts (fixed later)
- "Not found" answers are still `{ error }` objects, so they look different from validation errors: Phase 5.

## Try it
```powershell
pnpm dev
```

```powershell
curl "http://localhost:3000/api/projects?limit=abc"
```

## Reading
- https://hapi.dev/tutorials/validation/
- https://joi.dev/api/
