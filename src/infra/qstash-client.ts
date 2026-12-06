import { Client, Receiver } from "@upstash/qstash";

export function createQStashClient(config: { baseUrl: string; token: string }): Client {
  // devMode is off on purpose: the URL and the token come from the environment, never from the SDK's
  // automatic dev server.
  return new Client({ baseUrl: config.baseUrl, token: config.token, devMode: false });
}

export function createQStashReceiver(config: {
  currentSigningKey: string;
  nextSigningKey: string;
}): Receiver {
  return new Receiver({ ...config, devMode: false });
}
