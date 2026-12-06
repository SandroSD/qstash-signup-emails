import { describe, expect, it } from "vitest";
import { decideOutcome } from "../../src/domain/failure-sim.ts";

describe("decideOutcome", () => {
  it("proceeds when there is no simulation", () => {
    expect(decideOutcome(undefined, 0)).toEqual({ kind: "proceed" });
  });

  it("fails the first N deliveries, then proceeds", () => {
    const simulation = { mode: "fail-n", times: 2 } as const;
    expect(decideOutcome(simulation, 0)).toEqual({ kind: "fail" });
    expect(decideOutcome(simulation, 1)).toEqual({ kind: "fail" });
    expect(decideOutcome(simulation, 2)).toEqual({ kind: "proceed" });
  });

  it("is non-retryable on every delivery", () => {
    expect(decideOutcome({ mode: "non-retryable" }, 0)).toEqual({ kind: "non-retryable" });
    expect(decideOutcome({ mode: "non-retryable" }, 3)).toEqual({ kind: "non-retryable" });
  });

  it("asks for a retry only on the first delivery", () => {
    const simulation = { mode: "retry-after", seconds: 10 } as const;
    expect(decideOutcome(simulation, 0)).toEqual({ kind: "retry-after", seconds: 10 });
    expect(decideOutcome(simulation, 1)).toEqual({ kind: "proceed" });
  });

  it("is slow on every delivery", () => {
    expect(decideOutcome({ mode: "slow", ms: 500 }, 0)).toEqual({ kind: "slow", ms: 500 });
  });
});
