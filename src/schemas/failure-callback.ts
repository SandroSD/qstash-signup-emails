import { z } from "zod";

/**
 * Body QStash sends to the failure callback. Its exact shape is not verified yet, so the schema
 * accepts any JSON value and the handler only logs the names of its fields when it is an object.
 */
export const failureCallbackSchema = z.unknown();
