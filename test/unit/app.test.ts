import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.ts";
import { createLogger } from "../../src/infra/logger.ts";
import { FakeMailer } from "../../src/infra/mailer-fake.ts";
import { createQStashReceiver } from "../../src/infra/qstash-client.ts";
import { QStashSignatureVerifier } from "../../src/infra/qstash-verifier.ts";
import type { WelcomeEmailJob } from "../../src/types/job.ts";
import type { JobPublisher } from "../../src/types/queue.ts";
import { CURRENT_KEY, NEXT_KEY, signQStashJwt } from "./helpers/qstash-jwt.ts";
import { closeTestServers, testClient } from "./helpers/test-client.ts";

const BASE_URL = "http://app.test:3000";
const JOB_URL = `${BASE_URL}/jobs/welcome-email`;
const FAILED_URL = `${BASE_URL}/jobs/welcome-email/failed`;

afterEach(closeTestServers);

class FakePublisher implements JobPublisher {
  readonly published: WelcomeEmailJob[] = [];
  failWith: Error | null = null;
  deduplicated = false;

  async publishWelcomeEmail(job: WelcomeEmailJob) {
    if (this.failWith) {
      throw this.failWith;
    }
    this.published.push(job);
    return { messageId: "msg_test_1", deduplicated: this.deduplicated };
  }
}

function setup(options: { debugEndpoints?: boolean } = {}) {
  const publisher = new FakePublisher();
  const mailer = new FakeMailer();
  const app = createApp(
    {
      publicBaseUrl: BASE_URL,
      debugEndpoints: options.debugEndpoints ?? false,
      logger: createLogger("silent"),
      publisher,
      verifier: new QStashSignatureVerifier(
        createQStashReceiver({ currentSigningKey: CURRENT_KEY, nextSigningKey: NEXT_KEY }),
      ),
      mailer,
      now: () => new Date("2026-12-05T12:00:00.000Z"),
      sleep: async () => undefined,
    },
    { welcomeDelaySeconds: 30 },
  );
  return { app: testClient(app), publisher, mailer };
}

function jobBody(overrides: Partial<WelcomeEmailJob> = {}): string {
  const job: WelcomeEmailJob = {
    v: 1,
    signupId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
    email: "ada@example.com",
    name: "Ada",
    requestedAt: "2026-12-05T12:00:00.000Z",
    deliverAfter: "2026-12-05T12:00:30.000Z",
    ...overrides,
  };
  return JSON.stringify(job);
}

function deliver(
  app: ReturnType<typeof setup>["app"],
  body: string,
  options: { retried?: number; url?: string; signature?: string | null } = {},
) {
  const url = options.url ?? JOB_URL;
  const signature =
    options.signature === undefined
      ? signQStashJwt({ key: CURRENT_KEY, url, body })
      : options.signature;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "upstash-retried": String(options.retried ?? 0),
    "upstash-message-id": "msg_test_1",
  };
  if (signature !== null) {
    headers["upstash-signature"] = signature;
  }
  return app.request(new URL(url).pathname, { method: "POST", body, headers });
}

describe("GET /health", () => {
  it("answers ok", async () => {
    const { app } = setup();
    const response = await app.request("/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});

describe("POST /signup", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  const post = (body: unknown) =>
    ctx.app.request("/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  it("publishes a delayed welcome email job and answers 202", async () => {
    const response = await post({ email: "ada@example.com", name: "Ada" });
    expect(response.status).toBe(202);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      messageId: "msg_test_1",
      deduplicated: false,
      deliverAfter: "2026-12-05T12:00:30.000Z",
    });
    expect(ctx.publisher.published).toHaveLength(1);
    expect(ctx.publisher.published[0]?.email).toBe("ada@example.com");
  });

  it("rejects a failure simulation unless debug endpoints are on", async () => {
    const response = await post({
      email: "ada@example.com",
      name: "Ada",
      simulate: { mode: "non-retryable" },
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "simulation_disabled" });
    expect(ctx.publisher.published).toHaveLength(0);
  });

  it("accepts a failure simulation when debug endpoints are on", async () => {
    const debug = setup({ debugEndpoints: true });
    const response = await debug.app.request("/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "ada@example.com",
        name: "Ada",
        simulate: { mode: "fail-n", times: 2 },
      }),
    });
    expect(response.status).toBe(202);
    expect(debug.publisher.published[0]?.simulate).toEqual({ mode: "fail-n", times: 2 });
  });

  it("reports when QStash deduplicated the publish", async () => {
    ctx.publisher.deduplicated = true;
    const response = await post({ email: "ada@example.com", name: "Ada" });
    expect(((await response.json()) as { deduplicated: boolean }).deduplicated).toBe(true);
  });

  it("rejects invalid JSON with 400", async () => {
    expect((await post("{not json")).status).toBe(400);
  });

  it("rejects an invalid request with 400 and lists the problems", async () => {
    const response = await post({ email: "nope", name: "" });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { issues: { path: string }[] };
    expect(body.issues.map((issue) => issue.path).sort()).toEqual(["email", "name"]);
    expect(ctx.publisher.published).toHaveLength(0);
  });

  it("answers 502 when the queue is unavailable", async () => {
    ctx.publisher.failWith = new Error("connection refused");
    expect((await post({ email: "ada@example.com", name: "Ada" })).status).toBe(502);
  });
});

describe("POST /jobs/welcome-email", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it("sends the email for a correctly signed delivery", async () => {
    const response = await deliver(ctx.app, jobBody());
    expect(response.status).toBe(200);
    expect(ctx.mailer.list()).toHaveLength(1);
    expect(ctx.mailer.list()[0]).toMatchObject({
      to: "ada@example.com",
      attempt: 1,
      messageId: "msg_test_1",
    });
  });

  it("answers 401 and sends nothing when the signature header is missing", async () => {
    const response = await deliver(ctx.app, jobBody(), { signature: null });
    expect(response.status).toBe(401);
    expect(ctx.mailer.list()).toHaveLength(0);
  });

  it("answers 401 for a signature made with the wrong key", async () => {
    const body = jobBody();
    const signature = signQStashJwt({ key: "wrong", url: JOB_URL, body });
    expect((await deliver(ctx.app, body, { signature })).status).toBe(401);
    expect(ctx.mailer.list()).toHaveLength(0);
  });

  it("answers 401 for a signature issued for another endpoint", async () => {
    const body = jobBody();
    const signature = signQStashJwt({ key: CURRENT_KEY, url: FAILED_URL, body });
    expect((await deliver(ctx.app, body, { signature })).status).toBe(401);
  });

  it("answers 489 with the non-retryable header for a malformed payload", async () => {
    const response = await deliver(ctx.app, JSON.stringify({ hello: "world" }));
    expect(response.status).toBe(489);
    expect(response.headers.get("upstash-nonretryable-error")).toBe("true");
  });

  it("does not send the same sign-up twice when QStash delivers it again", async () => {
    await deliver(ctx.app, jobBody());
    const second = await deliver(ctx.app, jobBody(), { retried: 1 });
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ status: "already_sent" });
    expect(ctx.mailer.list()).toHaveLength(1);
  });

  it("fails with 500 for the first N deliveries and then sends (fail-n)", async () => {
    const body = jobBody({ simulate: { mode: "fail-n", times: 2 } });
    expect((await deliver(ctx.app, body, { retried: 0 })).status).toBe(500);
    expect((await deliver(ctx.app, body, { retried: 1 })).status).toBe(500);
    expect(ctx.mailer.list()).toHaveLength(0);
    expect((await deliver(ctx.app, body, { retried: 2 })).status).toBe(200);
    expect(ctx.mailer.list()[0]?.attempt).toBe(3);
  });

  it("answers 489 with the non-retryable header (non-retryable)", async () => {
    const response = await deliver(ctx.app, jobBody({ simulate: { mode: "non-retryable" } }));
    expect(response.status).toBe(489);
    expect(response.headers.get("upstash-nonretryable-error")).toBe("true");
    expect(ctx.mailer.list()).toHaveLength(0);
  });

  it("answers 503 with Retry-After on the first delivery (retry-after)", async () => {
    const body = jobBody({ simulate: { mode: "retry-after", seconds: 10 } });
    const first = await deliver(ctx.app, body, { retried: 0 });
    expect(first.status).toBe(503);
    expect(first.headers.get("retry-after")).toBe("10");
    expect((await deliver(ctx.app, body, { retried: 1 })).status).toBe(200);
  });

  it("waits before answering (slow)", async () => {
    const slept: number[] = [];
    const publisher = new FakePublisher();
    const mailer = new FakeMailer();
    const app = testClient(
      createApp(
        {
          publicBaseUrl: BASE_URL,
          debugEndpoints: false,
          logger: createLogger("silent"),
          publisher,
          verifier: new QStashSignatureVerifier(
            createQStashReceiver({ currentSigningKey: CURRENT_KEY, nextSigningKey: NEXT_KEY }),
          ),
          mailer,
          now: () => new Date("2026-12-05T12:00:00.000Z"),
          sleep: async (ms) => {
            slept.push(ms);
          },
        },
        { welcomeDelaySeconds: 30 },
      ),
    );
    const response = await deliver(app, jobBody({ simulate: { mode: "slow", ms: 750 } }));
    expect(response.status).toBe(200);
    expect(slept).toEqual([750]);
  });
});

describe("overlapping deliveries of the same message", () => {
  it("sends one email when a slow delivery overlaps with a second one", async () => {
    const mailer = new FakeMailer();
    let releaseFirst: () => void = () => undefined;
    let calls = 0;
    const app = testClient(
      createApp(
        {
          publicBaseUrl: BASE_URL,
          debugEndpoints: false,
          logger: createLogger("silent"),
          publisher: new FakePublisher(),
          verifier: new QStashSignatureVerifier(
            createQStashReceiver({ currentSigningKey: CURRENT_KEY, nextSigningKey: NEXT_KEY }),
          ),
          mailer,
          now: () => new Date("2026-12-05T12:00:00.000Z"),
          // Only the first (slow) delivery waits, until the second one has finished.
          sleep: () => {
            calls += 1;
            return calls === 1
              ? new Promise<void>((resolve) => {
                  releaseFirst = resolve;
                })
              : Promise.resolve();
          },
        },
        { welcomeDelaySeconds: 30 },
      ),
    );

    const slowBody = jobBody({ simulate: { mode: "slow", ms: 1000 } });
    const first = deliver(app, slowBody);
    // Wait until the first delivery is inside its sleep.
    while (calls === 0) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    const second = await deliver(app, jobBody(), { retried: 1 });
    expect(second.status).toBe(200);
    expect(mailer.list()).toHaveLength(1);

    releaseFirst();
    const firstResponse = await first;
    expect(firstResponse.status).toBe(200);
    expect(await firstResponse.json()).toEqual({ status: "already_sent" });
    expect(mailer.list()).toHaveLength(1);
  });
});

describe("POST /jobs/welcome-email/failed", () => {
  it("accepts a correctly signed failure callback", async () => {
    const { app } = setup();
    const response = await deliver(app, JSON.stringify({ status: 500 }), { url: FAILED_URL });
    expect(response.status).toBe(200);
  });

  it("rejects a callback without a valid signature", async () => {
    const { app } = setup();
    const response = await deliver(app, JSON.stringify({ status: 500 }), {
      url: FAILED_URL,
      signature: null,
    });
    expect(response.status).toBe(401);
  });
});

describe("GET /debug/outbox", () => {
  it("is not exposed unless debug endpoints are enabled", async () => {
    const { app } = setup({ debugEndpoints: false });
    expect((await app.request("/debug/outbox")).status).toBe(404);
  });

  it("lists the sent emails when enabled", async () => {
    const { app } = setup({ debugEndpoints: true });
    await deliver(app, jobBody());
    const response = await app.request("/debug/outbox");
    const body = (await response.json()) as { sent: { to: string }[] };
    expect(body.sent.map((email) => email.to)).toEqual(["ada@example.com"]);
  });
});

describe("errors", () => {
  it("answers 404 with a JSON error for an unknown route", async () => {
    const { app } = setup();
    const response = await app.request("/nope");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });

  it("answers 404 when a known path is called with the wrong method", async () => {
    const { app } = setup();
    expect((await app.request("/signup")).status).toBe(404);
  });

  it("answers 413 when the body is larger than the limit", async () => {
    const { app } = setup();
    const response = await app.request("/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "ada@example.com", name: "x".repeat(1_100_000) }),
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "payload_too_large" });
  });

  it("answers a generic 500 for an unexpected error and leaks nothing", async () => {
    class BrokenMailer extends FakeMailer {
      override send(): never {
        throw new Error("secret internal detail");
      }
    }
    const app = testClient(
      createApp(
        {
          publicBaseUrl: BASE_URL,
          debugEndpoints: false,
          logger: createLogger("silent"),
          publisher: new FakePublisher(),
          verifier: new QStashSignatureVerifier(
            createQStashReceiver({ currentSigningKey: CURRENT_KEY, nextSigningKey: NEXT_KEY }),
          ),
          mailer: new BrokenMailer(),
          now: () => new Date("2026-12-05T12:00:00.000Z"),
          sleep: async () => undefined,
        },
        { welcomeDelaySeconds: 30 },
      ),
    );
    const response = await deliver(app, jobBody());
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ error: "internal_error" });
    expect(text).not.toContain("secret");
  });
});
