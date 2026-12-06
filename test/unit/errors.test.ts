import { describe, expect, it } from "vitest";
import {
  AppError,
  InvalidJsonError,
  NonRetryableError,
  QueueUnavailableError,
  SimulatedUnavailableError,
  ValidationError,
} from "../../src/errors.ts";

describe("AppError classes", () => {
  it("carry the status, code and event the error handler needs", () => {
    const error = new InvalidJsonError();
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("InvalidJsonError");
    expect(error.status).toBe(400);
    expect(error.toJSON()).toEqual({ error: "invalid_json" });
  });

  it("lists the validation issues in the response body", () => {
    const error = new ValidationError([{ path: "email", message: "Invalid email" }]);
    expect(error.toJSON()).toEqual({
      error: "invalid_request",
      issues: [{ path: "email", message: "Invalid email" }],
    });
  });

  it("builds the non-retryable response QStash understands", () => {
    const error = new NonRetryableError({ code: "x", event: "y", message: "z" });
    expect(error.status).toBe(489);
    expect(error.headers).toEqual({ "Upstash-NonRetryable-Error": "true" });
    expect(error.logLevel).toBe("warn");
  });

  it("sets Retry-After on the simulated 503", () => {
    const error = new SimulatedUnavailableError(10);
    expect(error.status).toBe(503);
    expect(error.headers).toEqual({ "Retry-After": "10" });
  });

  it("keeps the cause and context out of the response body", () => {
    const error = new QueueUnavailableError({
      cause: new Error("connection refused"),
      context: { correlationId: "abc" },
    });
    expect(error.status).toBe(502);
    expect(error.logLevel).toBe("error");
    expect(error.cause).toBeInstanceOf(Error);
    expect(error.context).toEqual({ correlationId: "abc" });
    expect(error.toJSON()).toEqual({ error: "queue_unavailable" });
  });
});
