import { HTTP_STATUS, RESPONSE_STATUS } from "../constants.ts";
import type { Handler } from "../types/http.ts";

export const healthHandler: Handler<undefined> = () => ({
  status: HTTP_STATUS.OK,
  body: { status: RESPONSE_STATUS.OK },
});
