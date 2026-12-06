import { createHash, createHmac, randomUUID } from "node:crypto";

export const CURRENT_KEY = "test-current-signing-key";
export const NEXT_KEY = "test-next-signing-key";

export interface JwtOptions {
  key: string;
  url: string;
  body: string;
  issuer?: string;
  /** Seconds since the epoch. */
  issuedAt?: number;
  notBefore?: number;
  expiresAt?: number;
}

const encode = (value: string | Buffer): string => Buffer.from(value).toString("base64url");

/**
 * Builds a JWT with the claims QStash documents for Upstash-Signature: issuer "Upstash", the
 * destination URL as subject, a 5 minute lifetime and the SHA-256 of the body in base64url.
 * Signing with HS256 needs nothing but node:crypto, so the unit tests do not need a server.
 */
export function signQStashJwt(options: JwtOptions): string {
  const issuedAt = options.issuedAt ?? Math.floor(Date.now() / 1000);
  const header = encode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = encode(
    JSON.stringify({
      iss: options.issuer ?? "Upstash",
      sub: options.url,
      exp: options.expiresAt ?? issuedAt + 300,
      nbf: options.notBefore ?? issuedAt,
      iat: issuedAt,
      jti: randomUUID(),
      body: createHash("sha256").update(options.body).digest("base64url"),
    }),
  );
  const signature = createHmac("sha256", options.key)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}
