import { RESPONSE_STATUS } from "../constants.ts";
import type { Handler } from "../types/http.ts";

export const healthHandler: Handler<undefined> = () => ({
  status: 200,
  body: { status: RESPONSE_STATUS.OK },
});
