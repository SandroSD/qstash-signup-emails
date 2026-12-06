# qstash-signup-emails

Reliable delayed sign-up emails in Node.js and TypeScript, built on [QStash](https://upstash.com/docs/qstash?utm_source=sandro-dezerio), Upstash's managed HTTP message queue. A sign-up publishes a message with a delay. QStash delivers it to a job endpoint, retries it when the endpoint fails, and moves it to a dead-letter queue when it should not be retried.

The example is small on purpose. It is meant to be read, run and broken.

> I built this while exploring different tools for reliable delayed emails. Upstash covered my time for this work; the code, the measurements and the conclusions are my own.

## What it shows

- A delayed message (`delay`) and a retry schedule (`retries`, `retryDelay`).
- Signature verification of every delivery, using the raw body and the published URL.
- Deduplication of a repeated publish (`deduplicationId`).
- A non-retryable answer (`489` plus `Upstash-NonRetryable-Error: true`) and the dead-letter queue.
- A consumer that is safe when the same message arrives twice, because delivery is at-least-once.
- Failure scenarios you can trigger on demand, so you can watch each behaviour instead of trusting a description.

```mermaid
sequenceDiagram
    participant Client
    participant App as App (POST /signup)
    participant Q as QStash
    participant Job as App (POST /jobs/welcome-email)
    Client->>App: sign up (email, name)
    App->>Q: publish message with delay and deduplication id
    App-->>Client: 202 Accepted
    Q->>Job: deliver after the delay (signed)
    Job->>Job: verify signature, parse, check duplicates
    Job-->>Q: 200 (sent) / 500 (retry) / 489 (do not retry)
```

## Requirements

- Node.js 24 or newer.
- pnpm. The `packageManager` field pins the exact version, and pnpm switches to it by itself.
- Docker, to run the local QStash dev server. Docker Desktop on Windows works.

On Windows, run the commands in PowerShell. Git Bash can fail while unzipping the dev server binary.

## Quick start

```powershell
pnpm install
cp .env.example .env
```

Open `.env` and fill in the four required variables, following [Environment variables](#environment-variables). For the local dev server, use the values in the "Local dev server" column. Set `DEBUG_ENDPOINTS=true` too, because the demo reads the fake outbox, and `WELCOME_DELAY_SECONDS=10` to make the demo quicker. Then:

```powershell
docker compose up -d qstash
pnpm start
```

`pnpm dev` does the same but restarts the app whenever a file changes. The fake mailer keeps its emails in memory, so a restart empties it. Use `pnpm start` when you run the scenarios.

In a second terminal, run a scenario:

```powershell
pnpm demo signup
```

The other scenarios are `retries`, `non-retryable` and `duplicate`. The app logs one JSON line per event (`signup.accepted`, `qstash.published`, `job.received`, `mail.sent`, ...) so you can follow a message from publish to delivery.

## Scenarios

| Command                   | What the job endpoint does      | What you should see in QStash                                          |
| ------------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| `pnpm demo signup`        | Sends the email                 | One delivery, after the delay                                          |
| `pnpm demo retries`       | Answers `500` twice, then sends | Three deliveries, `Upstash-Retried` 0, 1, 2                            |
| `pnpm demo non-retryable` | Answers `489`                   | One delivery, no retries, the message in the dead-letter queue         |
| `pnpm demo duplicate`     | Sends the email once            | The second publish is accepted but not enqueued (`deduplicated: true`) |

Other simulations are available in the `simulate` field of `POST /signup`: `retry-after` (a `503` with `Retry-After`) and `slow` (sleeps before answering). The `simulate` field only works with `DEBUG_ENDPOINTS=true`. Without it, `POST /signup` answers `400` with `simulation_disabled`.

## API

| Method and path                   | Purpose                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `POST /signup`                    | Body `{ "email", "name", "simulate"? }`. Publishes the welcome email job. Answers `202`. |
| `POST /jobs/welcome-email`        | Called by QStash. Verifies the signature, then sends the email.                          |
| `POST /jobs/welcome-email/failed` | Failure callback that QStash calls when a message is out of retries.                     |
| `GET /health`                     | Liveness check.                                                                          |
| `GET /debug/outbox`               | The emails the fake mailer "sent". Only with `DEBUG_ENDPOINTS=true`.                     |

## Environment variables

All settings come from environment variables and are validated at startup. [`.env.example`](.env.example) lists them with empty values: copy it to `.env` and fill it in. `.env` is ignored by git, so your values stay on your machine. An empty optional variable uses its default. If a required one is empty, the app stops at startup and names it.

### Required

| Variable                     | What it is                                                                                                     | Local dev server                                                   | Upstash Console (real service)                                                        |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `PUBLIC_BASE_URL`            | Origin where QStash reaches this app. It is the base of every URL QStash signs, so it must be the public one.  | `http://host.docker.internal:3000` (the dev server runs in Docker) | The public HTTPS URL of your deployment. `localhost` is not reachable from the cloud. |
| `QSTASH_TOKEN`               | Token the app uses to publish messages.                                                                        | Test user 1 token, from the local development page below           | The `QSTASH_TOKEN` shown on the QStash page of the console.                           |
| `QSTASH_CURRENT_SIGNING_KEY` | Key that verifies the signature of each delivery.                                                              | Test user 1 current signing key                                    | The `QSTASH_CURRENT_SIGNING_KEY` on the same page.                                    |
| `QSTASH_NEXT_SIGNING_KEY`    | The key QStash will use after the next rotation. Both keys are checked, so a rotation does not break delivery. | Test user 1 next signing key                                       | The `QSTASH_NEXT_SIGNING_KEY` on the same page.                                       |

Where to get them:

- **Local dev server.** The [QStash local development page](https://upstash.com/docs/qstash/howto/local-development?utm_source=sandro-dezerio) lists the public test credentials of its test users. Copy the four values of user 1. They are documented test values, not secrets, and they only work against the dev server. The dev server also prints the same four values when it starts: run `docker compose logs qstash`.
- **Real service.** Create an account at the [Upstash Console](https://console.upstash.com/qstash?utm_source=sandro-dezerio) (sign-in with GitHub, Google or email works) and open the QStash page. It shows `QSTASH_URL`, `QSTASH_TOKEN` and the two signing keys. These are real secrets: never commit them, never paste them in an issue. The free plan has a daily message limit and every delivery attempt counts as a message, so check the current limits in the QStash documentation before running the retry scenarios against it.

### Optional

| Variable                | Default                 | What it is                                                                                                               |
| ----------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `QSTASH_URL`            | `http://localhost:8080` | QStash API address. Leave empty for the local dev server. For the real service, copy the `QSTASH_URL` from the console.  |
| `PORT`                  | `3000`                  | Port this app listens on. If you change it, change `PUBLIC_BASE_URL` too.                                                |
| `LOG_LEVEL`             | `info`                  | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`.                                                          |
| `WELCOME_DELAY_SECONDS` | `30`                    | Delay before the email is delivered.                                                                                     |
| `QSTASH_RETRIES`        | `3`                     | Retries after the first delivery.                                                                                        |
| `QSTASH_RETRY_DELAY`    | empty                   | Retry delay as an expression in milliseconds, for example `1000 * (1 + retried)`. Empty uses the QStash default backoff. |
| `DEBUG_ENDPOINTS`       | `false`                 | `true` exposes `GET /debug/outbox` and accepts the `simulate` field. Keep it `false` anywhere that is not your own machine. |

## Project layout

```text
src/
  constants.ts        every constant: headers, limits, defaults, error codes, log event names
  types/              interfaces and types only, one file per area (job, queue, mailer, http, ...)
  schemas/            zod schemas only: environment, sign-up request, job message, simulations
  config/             load-config.ts reads and validates the environment
  errors/             AppError and its subclasses, grouped by kind (request, job, queue)
  domain/             pure functions: build the job, deduplication id, failure simulations
  infra/              code that talks to the outside: QStash client, publisher, verifier, fake mailer, logger
  http/
    routes.ts         the route table: method, path and zod schema of every endpoint
    mount.ts          registers each route and calls its handler
    body-readers.ts   reads the raw body, verifies the signature, validates with the route schema
    error-handler.ts  the only place that turns an error into a response and a log line
  handlers/           one small file per endpoint; they only decide what to answer
  app.ts              Express app factory
  server.ts           wiring and startup
test/unit/            unit tests, including signature checks with hand-made JWTs
scripts/demo.ts       the scenarios above
compose.yaml          local QStash dev server
```

One rule keeps files easy to read: a file holds one kind of thing. Types and interfaces live in `types/`, schemas in `schemas/`, constants in `constants.ts`, and functions and classes in their own files.

### Adding an endpoint

1. If it has a body, write its zod schema in `src/schemas/`.
2. Add it to `src/http/routes.ts` with its method, path and that schema.
3. Write its handler in `src/handlers/`. It receives the validated, typed body and returns a status and a body, or throws an `AppError`.
4. Register it in `src/handlers/index.ts`. The compiler fails until every route has a handler.

## Development

```powershell
pnpm check
```

runs the type check, the linter and the tests. The tests start the app on a local port and call it over HTTP, but need no QStash: signatures are built with `node:crypto`.

## Limits of the local dev server

The dev server keeps everything in memory, does not bill, and is licensed for development only. It tells you how the API behaves, not how fast or how expensive the real service is. Do not use it in production and do not read latency or billing numbers from it.

## About QStash

QStash is a product of [Upstash](https://upstash.com/?utm_source=sandro-dezerio). The [QStash documentation](https://upstash.com/docs/qstash?utm_source=sandro-dezerio) covers retries, deduplication, signatures and the local development server in depth.

## License

[MIT](LICENSE)
