import { z } from "zod";

const emptyToUndefined = (value: string | undefined) =>
  value === undefined || value.trim() === "" ? undefined : value.trim();

const booleanFlag = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .default(false);

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  PUBLIC_BASE_URL: z.url().transform((value) => value.replace(/\/+$/, "")),
  QSTASH_URL: z.url().default("http://localhost:8080"),
  QSTASH_TOKEN: z.string().min(1),
  QSTASH_CURRENT_SIGNING_KEY: z.string().min(1),
  QSTASH_NEXT_SIGNING_KEY: z.string().min(1),
  WELCOME_DELAY_SECONDS: z.coerce.number().int().min(0).default(30),
  QSTASH_RETRIES: z.coerce.number().int().min(0).default(3),
  QSTASH_RETRY_DELAY: z.string().optional().transform(emptyToUndefined),
  DEBUG_ENDPOINTS: booleanFlag,
});

export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
