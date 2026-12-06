import { envSchema } from "../schemas/env.ts";
import type { Config } from "../types/config.ts";

/** Validates the environment. Variables that are empty or only spaces count as not set. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const filled = Object.fromEntries(
    Object.entries(env)
      .filter((entry): entry is [string, string] => entry[1] !== undefined)
      .map(([key, value]) => [key, value.trim()])
      .filter(([, value]) => value !== ""),
  );
  const result = envSchema.safeParse(filled);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => {
        const message =
          issue.code === "invalid_type" && issue.input === undefined
            ? "is required but empty or missing (see .env.example and the README)"
            : issue.message;
        return `  - ${issue.path.join(".")}: ${message}`;
      })
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
