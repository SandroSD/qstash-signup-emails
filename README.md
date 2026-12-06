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
docker compose up -d qstash
pnpm dev
```

In a second terminal, run a scenario:

```powershell
pnpm demo signup
```

The other scenarios are `retries`, `non-retryable` and `duplicate`. The app logs one JSON line per event (`signup.accepted`, `qstash.published`, `job.received`, `mail.sent`, ...) so you can follow a message from publish to delivery.

The credentials in `.env.example` are the public test credentials of the QStash dev server. They are not secrets.

## Scenarios

| Command                   | What the job endpoint does      | What you should see in QStash                                          |
| ------------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| `pnpm demo signup`        | Sends the email                 | One delivery, after the delay                                          |
| `pnpm demo retries`       | Answers `500` twice, then sends | Three deliveries, `Upstash-Retried` 0, 1, 2                            |
| `pnpm demo non-retryable` | Answers `489`                   | One delivery, no retries, the message in the dead-letter queue         |
| `pnpm demo duplicate`     | Sends the email once            | The second publish is accepted but not enqueued (`deduplicated: true`) |

Other simulations are available in the `simulate` field of `POST /signup`: `retry-after` (a `503` with `Retry-After`) and `slow` (sleeps before answering).

## API

| Method and path                   | Purpose                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `POST /signup`                    | Body `{ "email", "name", "simulate"? }`. Publishes the welcome email job. Answers `202`. |
| `POST /jobs/welcome-email`        | Called by QStash. Verifies the signature, then sends the email.                          |
| `POST /jobs/welcome-email/failed` | Failure callback that QStash calls when a message is out of retries.                     |
| `GET /health`                     | Liveness check.                                                                          |
| `GET /debug/outbox`               | The emails the fake mailer "sent". Only with `DEBUG_ENDPOINTS=true`.                     |

## Configuration

All settings come from environment variables and are validated at startup. See [`.env.example`](.env.example).

| Variable                                                | Default                       | Meaning                                                                                    |
| ------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------ |
| `PUBLIC_BASE_URL`                                       | none                          | Origin where QStash reaches this app. It is the base of every URL QStash signs.            |
| `QSTASH_URL`, `QSTASH_TOKEN`                            | `http://localhost:8080`, none | QStash API and token.                                                                      |
| `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | none                          | Keys used to verify deliveries. Both are checked, so key rotation does not break delivery. |
| `WELCOME_DELAY_SECONDS`                                 | `30`                          | Delay before the email is delivered.                                                       |
| `QSTASH_RETRIES`                                        | `3`                           | Retries after the first delivery.                                                          |
| `QSTASH_RETRY_DELAY`                                    | empty                         | Retry delay expression in milliseconds. Empty uses the QStash default backoff.             |
| `DEBUG_ENDPOINTS`                                       | `false`                       | Exposes `GET /debug/outbox`.                                                               |

## Project layout

```text
src/
  constants.ts       header names, limits, error codes, log event names
  errors.ts          AppError and its subclasses: status, code and headers in one place
  config.ts          environment validation (zod)
  app.ts             Express app factory
  server.ts          wiring and startup
  http/
    routes.ts        the route table: method, path and zod schema of every endpoint
    mount.ts         reads, verifies and validates each request, then calls its handler
    error-handler.ts the only place that turns an error into a response and a log line
    types.ts         handler types
  handlers/          one small file per endpoint; they only decide what to answer
  domain/            job payload, deduplication id, failure simulations
  infra/             QStash publisher and signature verifier, fake mailer, logger
test/unit/           unit tests, including signature checks with hand-made JWTs
scripts/demo.ts      the scenarios above
compose.yaml         local QStash dev server
```

### Adding an endpoint

1. Add it to `src/http/routes.ts` with its method, path and the zod schema of its body.
2. Write its handler in `src/handlers/`. It receives the validated, typed body and returns a status and a body, or throws an `AppError`.
3. Register it in `src/handlers/index.ts`. The compiler fails until every route has a handler.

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
