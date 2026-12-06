import { HTTP_STATUS, LOG_EVENTS, RESPONSE_STATUS } from "../constants.ts";
import type { AppDeps } from "../types/deps.ts";
import type { Handler } from "../types/http.ts";

/** QStash calls this when a message has used all its retries or answered 489. */
export function createWelcomeEmailFailedHandler(deps: AppDeps): Handler<unknown> {
  return ({ body }) => {
    const fields = typeof body === "object" && body !== null ? Object.keys(body) : [];
    deps.logger.warn({ event: LOG_EVENTS.DLQ_CALLBACK, fields }, LOG_EVENTS.DLQ_CALLBACK);
    return { status: HTTP_STATUS.OK, body: { status: RESPONSE_STATUS.RECEIVED } };
  };
}
