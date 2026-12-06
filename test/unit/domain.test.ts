import { describe, expect, it } from "vitest";
import { welcomeDeduplicationId } from "../../src/domain/deduplication.ts";
import { buildWelcomeEmailJob } from "../../src/domain/welcome-email-job.ts";
import { signupRequestSchema } from "../../src/schemas/signup.ts";
import { welcomeEmailJobSchema } from "../../src/schemas/welcome-email-job.ts";

describe("welcomeDeduplicationId", () => {
  it("is the same for the same address, ignoring case and surrounding spaces", () => {
    expect(welcomeDeduplicationId("Ada@Example.com ")).toBe(
      welcomeDeduplicationId("ada@example.com"),
    );
  });

  it("differs between addresses and does not contain the address", () => {
    const first = welcomeDeduplicationId("ada@example.com");
    expect(first).not.toBe(welcomeDeduplicationId("grace@example.com"));
    expect(first).not.toContain("ada");
    expect(first).toMatch(/^welcome-[0-9a-f]{32}$/);
  });
});

describe("buildWelcomeEmailJob", () => {
  it("builds a job that passes its own schema and delivers after the delay", () => {
    const now = new Date("2026-12-05T12:00:00.000Z");
    const job = buildWelcomeEmailJob({ email: "ada@example.com", name: "Ada" }, now, 30);
    expect(welcomeEmailJobSchema.safeParse(job).success).toBe(true);
    expect(job.requestedAt).toBe("2026-12-05T12:00:00.000Z");
    expect(job.deliverAfter).toBe("2026-12-05T12:00:30.000Z");
  });
});

describe("signupRequestSchema", () => {
  it("rejects an invalid email", () => {
    expect(signupRequestSchema.safeParse({ email: "nope", name: "Ada" }).success).toBe(false);
  });

  it("rejects an unknown simulation mode", () => {
    const result = signupRequestSchema.safeParse({
      email: "ada@example.com",
      name: "Ada",
      simulate: { mode: "explode" },
    });
    expect(result.success).toBe(false);
  });
});
