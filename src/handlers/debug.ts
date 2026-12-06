import { HTTP_STATUS } from "../constants.ts";
import type { AppDeps } from "../types/deps.ts";
import type { Handler } from "../types/http.ts";

export function createDebugOutboxHandler(deps: AppDeps): Handler<undefined> {
  return () => ({ status: HTTP_STATUS.OK, body: { sent: deps.mailer.list() } });
}
