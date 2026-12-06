import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config/load-config.ts";
import { CONFIG_DEFAULTS } from "../../src/constants.ts";

const required = {
  PUBLIC_BASE_URL: "http://app.test:3000/",
  QSTASH_TOKEN: "token",
  QSTASH_CURRENT_SIGNING_KEY: "current",
  QSTASH_NEXT_SIGNING_KEY: "next",
};

describe("loadConfig", () => {
  it("applies the defaults when optional variables are missing", () => {
    const config = loadConfig(required);
    expect(config.PORT).toBe(CONFIG_DEFAULTS.PORT);
    expect(config.QSTASH_URL).toBe(CONFIG_DEFAULTS.QSTASH_URL);
    expect(config.WELCOME_DELAY_SECONDS).toBe(CONFIG_DEFAULTS.WELCOME_DELAY_SECONDS);
    expect(config.QSTASH_RETRIES).toBe(CONFIG_DEFAULTS.QSTASH_RETRIES);
    expect(config.QSTASH_RETRY_DELAY).toBeUndefined();
    expect(config.DEBUG_ENDPOINTS).toBe(false);
  });

  it("treats empty variables like missing ones, as in an untouched .env.example", () => {
    const config = loadConfig({
      ...required,
      PORT: "",
      LOG_LEVEL: "  ",
      QSTASH_URL: "",
      WELCOME_DELAY_SECONDS: "",
      QSTASH_RETRIES: "",
      QSTASH_RETRY_DELAY: "",
      DEBUG_ENDPOINTS: "",
    });
    expect(config.PORT).toBe(CONFIG_DEFAULTS.PORT);
    expect(config.LOG_LEVEL).toBe(CONFIG_DEFAULTS.LOG_LEVEL);
    expect(config.QSTASH_RETRY_DELAY).toBeUndefined();
    expect(config.DEBUG_ENDPOINTS).toBe(false);
  });

  it("strips the trailing slash of the public URL", () => {
    expect(loadConfig(required).PUBLIC_BASE_URL).toBe("http://app.test:3000");
  });

  it("names every required variable that is empty", () => {
    expect(() => loadConfig({ ...required, QSTASH_TOKEN: "", PUBLIC_BASE_URL: "" })).toThrow(
      /PUBLIC_BASE_URL[\s\S]*QSTASH_TOKEN|QSTASH_TOKEN[\s\S]*PUBLIC_BASE_URL/,
    );
  });

  it("reads the optional values when they are set", () => {
    const config = loadConfig({
      ...required,
      PORT: "4000",
      QSTASH_RETRY_DELAY: "1000 * (1 + retried)",
      DEBUG_ENDPOINTS: "true",
    });
    expect(config.PORT).toBe(4000);
    expect(config.QSTASH_RETRY_DELAY).toBe("1000 * (1 + retried)");
    expect(config.DEBUG_ENDPOINTS).toBe(true);
  });
});
