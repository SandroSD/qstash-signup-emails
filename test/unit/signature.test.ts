import { describe, expect, it } from "vitest";
import { createQStashReceiver } from "../../src/infra/qstash-client.ts";
import { QStashSignatureVerifier } from "../../src/infra/qstash-verifier.ts";
import { CURRENT_KEY, NEXT_KEY, signQStashJwt } from "./helpers/qstash-jwt.ts";

const URL = "http://app.test:3000/jobs/welcome-email";
const BODY = JSON.stringify({ hello: "world" });

const verifier = new QStashSignatureVerifier(
  createQStashReceiver({ currentSigningKey: CURRENT_KEY, nextSigningKey: NEXT_KEY }),
);

const now = () => Math.floor(Date.now() / 1000);

describe("QStashSignatureVerifier", () => {
  it("accepts a signature made with the current signing key", async () => {
    const signature = signQStashJwt({ key: CURRENT_KEY, url: URL, body: BODY });
    expect(await verifier.verify({ signature, body: BODY, url: URL })).toEqual({ ok: true });
  });

  it("accepts a signature made with the next signing key (key rotation)", async () => {
    const signature = signQStashJwt({ key: NEXT_KEY, url: URL, body: BODY });
    expect(await verifier.verify({ signature, body: BODY, url: URL })).toEqual({ ok: true });
  });

  it("rejects a signature made with an unknown key", async () => {
    const signature = signQStashJwt({ key: "some-other-key", url: URL, body: BODY });
    const result = await verifier.verify({ signature, body: BODY, url: URL });
    expect(result.ok).toBe(false);
  });

  it("rejects a signature issued for a different URL", async () => {
    const signature = signQStashJwt({
      key: CURRENT_KEY,
      url: "http://app.test:3000/other",
      body: BODY,
    });
    const result = await verifier.verify({ signature, body: BODY, url: URL });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects a body that was changed after signing", async () => {
    const signature = signQStashJwt({ key: CURRENT_KEY, url: URL, body: BODY });
    const result = await verifier.verify({ signature, body: `${BODY} `, url: URL });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects an expired signature", async () => {
    const issuedAt = now() - 3600;
    const signature = signQStashJwt({ key: CURRENT_KEY, url: URL, body: BODY, issuedAt });
    const result = await verifier.verify({ signature, body: BODY, url: URL });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects a signature that is not valid yet", async () => {
    const signature = signQStashJwt({
      key: CURRENT_KEY,
      url: URL,
      body: BODY,
      notBefore: now() + 3600,
    });
    const result = await verifier.verify({ signature, body: BODY, url: URL });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects a signature from another issuer", async () => {
    const signature = signQStashJwt({ key: CURRENT_KEY, url: URL, body: BODY, issuer: "Someone" });
    const result = await verifier.verify({ signature, body: BODY, url: URL });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects a missing signature header", async () => {
    expect(await verifier.verify({ signature: null, body: BODY, url: URL })).toEqual({
      ok: false,
      reason: "missing_signature",
    });
  });

  it("rejects text that is not a JWT", async () => {
    const result = await verifier.verify({ signature: "not-a-jwt", body: BODY, url: URL });
    expect(result).toMatchObject({ ok: false });
  });

  it("rethrows errors that are not signature errors", async () => {
    const withoutKeys = new QStashSignatureVerifier(
      createQStashReceiver({ currentSigningKey: "", nextSigningKey: "" }),
    );
    const signature = signQStashJwt({ key: CURRENT_KEY, url: URL, body: BODY });
    await expect(withoutKeys.verify({ signature, body: BODY, url: URL })).rejects.toThrow();
  });
});
