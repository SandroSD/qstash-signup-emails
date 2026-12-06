import { z } from "zod";
import { CONFIG_DEFAULTS, LOG_LEVELS } from "../constants.ts";

const booleanFlag = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .default(false);

/** Environment variables of the app. An empty variable counts as missing, so its default applies. */
export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(CONFIG_DEFAULTS.PORT),
  LOG_LEVEL: z.enum(LOG_LEVELS).default(CONFIG_DEFAULTS.LOG_LEVEL),
  PUBLIC_BASE_URL: z.url().transform((value) => value.replace(/\/+$/, "")),
  QSTASH_URL: z.url().default(CONFIG_DEFAULTS.QSTASH_URL),
  QSTASH_TOKEN: z.string().min(1),
  QSTASH_CURRENT_SIGNING_KEY: z.string().min(1),
  QSTASH_NEXT_SIGNING_KEY: z.string().min(1),
  WELCOME_DELAY_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .default(CONFIG_DEFAULTS.WELCOME_DELAY_SECONDS),
  QSTASH_RETRIES: z.coerce.number().int().min(0).default(CONFIG_DEFAULTS.QSTASH_RETRIES),
  QSTASH_RETRY_DELAY: z.string().optional(),
  DEBUG_ENDPOINTS: booleanFlag,
});
