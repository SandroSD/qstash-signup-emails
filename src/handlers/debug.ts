import type { AppDeps } from "../types/deps.ts";
import type { Handler } from "../types/http.ts";

export function createDebugOutboxHandler(deps: AppDeps): Handler<undefined> {
  return () => ({ status: 200, body: { sent: deps.mailer.list() } });
}
