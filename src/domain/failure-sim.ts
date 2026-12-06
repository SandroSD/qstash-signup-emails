import type { JobOutcome, Simulation } from "../types/job.ts";

/**
 * Decides what the job endpoint does for a delivery. `retried` is the value of the
 * Upstash-Retried header: 0 on the first delivery, 1 on the first retry, and so on.
 */
export function decideOutcome(simulation: Simulation | undefined, retried: number): JobOutcome {
  if (simulation === undefined) {
    return { kind: "proceed" };
  }
  switch (simulation.mode) {
    case "fail-n":
      return retried < simulation.times ? { kind: "fail" } : { kind: "proceed" };
    case "non-retryable":
      return { kind: "non-retryable" };
    case "retry-after":
      return retried === 0
        ? { kind: "retry-after", seconds: simulation.seconds }
        : { kind: "proceed" };
    case "slow":
      return { kind: "slow", ms: simulation.ms };
  }
}
