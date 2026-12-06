// Runs one scenario against the app that is already running (pnpm dev) and the local QStash dev server.
// Usage: pnpm demo <signup|retries|non-retryable|duplicate>
import { setTimeout as sleep } from "node:timers/promises";
import { Client } from "@upstash/qstash";
import { CONFIG_DEFAULTS } from "../src/constants.ts";
import { routes } from "../src/http/routes.ts";

type Scenario = "signup" | "retries" | "non-retryable" | "duplicate";
const scenarios: Scenario[] = ["signup", "retries", "non-retryable", "duplicate"];

const scenario = process.argv[2] as Scenario | undefined;
if (scenario === undefined || !scenarios.includes(scenario)) {
  console.error(`Usage: pnpm demo <${scenarios.join("|")}>`);
  process.exit(1);
}

const appUrl =
  process.env.APP_URL ?? `http://localhost:${process.env.PORT ?? CONFIG_DEFAULTS.PORT}`;
const email = `demo-${Date.now()}@example.com`;

interface SignupResponse {
  signupId: string;
  messageId: string;
  deduplicated: boolean;
  deliverAfter: string;
}

interface OutboxResponse {
  sent: { signupId: string; to: string; attempt: number; sentAt: string }[];
}

const log = (message: string) =>
  console.log(`${new Date().toISOString().slice(11, 23)} ${message}`);

async function signup(simulate?: object): Promise<SignupResponse> {
  let response: Response;
  try {
    response = await fetch(`${appUrl}${routes.signup.path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, name: "Ada", ...(simulate ? { simulate } : {}) }),
    });
  } catch {
    log(`cannot reach the app at ${appUrl}. Is it running? (pnpm start)`);
    process.exit(1);
  }
  const body = (await response.json()) as SignupResponse;
  log(`POST ${routes.signup.path} -> ${response.status} ${JSON.stringify(body)}`);
  if (response.status !== 202) {
    process.exit(1);
  }
  return body;
}

async function waitForEmail(signupId: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${appUrl}${routes.debugOutbox.path}`);
      if (response.status === 404) {
        log("the outbox is not exposed: set DEBUG_ENDPOINTS=true in .env and restart the app");
        process.exit(1);
      }
      const outbox = (await response.json()) as OutboxResponse;
      const sent = outbox.sent.find((item) => item.signupId === signupId);
      if (sent) {
        log(`email sent to ${sent.to} on delivery number ${sent.attempt}`);
        return true;
      }
    } catch {
      // The app may be restarting for a moment. Keep trying until the deadline.
    }
    await sleep(500);
  }
  log(`no email after ${timeoutMs / 1000} s`);
  return false;
}

switch (scenario) {
  case "signup": {
    const { signupId } = await signup();
    await waitForEmail(signupId, 60_000);
    break;
  }
  case "retries": {
    // The endpoint answers 500 twice, so the email is sent on the third delivery.
    const { signupId } = await signup({ mode: "fail-n", times: 2 });
    await waitForEmail(signupId, 90_000);
    break;
  }
  case "non-retryable": {
    // The endpoint answers 489 with the non-retryable header: QStash must not retry.
    const { signupId, messageId } = await signup({ mode: "non-retryable" });
    const sent = await waitForEmail(signupId, 30_000);
    log(sent ? "unexpected: the email was sent" : "as expected, nothing was sent");
    const client = new Client({
      baseUrl: process.env.QSTASH_URL ?? CONFIG_DEFAULTS.QSTASH_URL,
      token: process.env.QSTASH_TOKEN ?? "",
      devMode: false,
    });
    const dlq = await client.dlq.listMessages();
    const ours = dlq.messages.filter((message) => message.messageId === messageId);
    log(
      `dead-letter queue: ${dlq.messages.length} message(s) in total, ${ours.length} from this run` +
        (ours[0] ? `, last response status ${ours[0].responseStatus}` : ""),
    );
    break;
  }
  case "duplicate": {
    // The same address twice in a row: QStash accepts both calls but enqueues one message.
    const first = await signup();
    const second = await signup();
    log(`first deduplicated: ${first.deduplicated}, second deduplicated: ${second.deduplicated}`);
    await waitForEmail(first.signupId, 60_000);
    break;
  }
}
