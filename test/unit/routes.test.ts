import { describe, expect, it } from "vitest";
import { routes, routeUrl } from "../../src/http/routes.ts";

describe("route table", () => {
  const entries = Object.values(routes);

  it("has no two routes with the same method and path", () => {
    const keys = entries.map((route) => `${route.method} ${route.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("starts every path with a slash and never ends one with a slash", () => {
    for (const route of entries) {
      expect(route.path).toMatch(/^\/[^?#]*[^/?#]$|^\/$/);
    }
  });

  it("gives every route that reads a body a schema, and no other route", () => {
    for (const route of entries) {
      expect("body" in route).toBe(route.kind !== "plain");
    }
  });

  it("builds the public URL QStash signs", () => {
    expect(routeUrl("http://app.test:3000", routes.welcomeEmail)).toBe(
      "http://app.test:3000/jobs/welcome-email",
    );
  });
});
