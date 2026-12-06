import type { AppDeps } from "../deps.ts";
import type { Handler } from "../http/types.ts";

export function createDebugOutboxHandler(deps: AppDeps): Handler<undefined> {
  return () => ({ status: 200, body: { sent: deps.mailer.list() } });
}
