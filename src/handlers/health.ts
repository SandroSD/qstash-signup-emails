import type { Handler } from "../http/types.ts";

export const healthHandler: Handler<undefined> = () => ({ status: 200, body: { status: "ok" } });
