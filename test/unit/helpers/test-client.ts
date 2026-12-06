import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";

const servers = new Set<Server>();

async function listen(app: Express): Promise<string> {
  const server = app.listen(0, "127.0.0.1");
  servers.add(server);
  await once(server, "listening");
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/**
 * Talks to the Express app over a real HTTP connection on an ephemeral port, the same way QStash
 * and the clients do. The server starts on the first request. Call closeTestServers after each test.
 */
export function testClient(app: Express): {
  request(path: string, init?: RequestInit): Promise<Response>;
} {
  let baseUrl: Promise<string> | undefined;
  return {
    async request(path, init) {
      baseUrl ??= listen(app);
      return fetch(`${await baseUrl}${path}`, init);
    },
  };
}

export async function closeTestServers(): Promise<void> {
  await Promise.all(
    [...servers].map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections();
        }),
    ),
  );
  servers.clear();
}
