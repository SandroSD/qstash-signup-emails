import { LOG_EVENTS } from "../constants.ts";
import type { AppDeps } from "../deps.ts";
import type { Handler } from "../http/types.ts";

/** QStash calls this when a message has used all its retries or answered 489. */
export function createWelcomeEmailFailedHandler(deps: AppDeps): Handler<unknown> {
  return ({ body }) => {
    const fields = typeof body === "object" && body !== null ? Object.keys(body) : [];
    deps.logger.warn({ event: LOG_EVENTS.DLQ_CALLBACK, fields }, LOG_EVENTS.DLQ_CALLBACK);
    return { status: 200, body: { status: "received" } };
  };
}
