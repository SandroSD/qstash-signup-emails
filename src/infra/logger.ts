import { pino } from "pino";
import type { Logger } from "../types/logger.ts";

export function createLogger(level: string): Logger {
  return pino({
    level,
    base: null,
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}
