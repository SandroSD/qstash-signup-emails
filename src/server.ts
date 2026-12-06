import { setTimeout as sleep } from "node:timers/promises";
import { createApp } from "./app.ts";
import { loadConfig } from "./config/load-config.ts";
import { LOG_EVENTS } from "./constants.ts";
import { createLogger } from "./infra/logger.ts";
import { FakeMailer } from "./infra/mailer-fake.ts";
import { createQStashClient, createQStashReceiver } from "./infra/qstash-client.ts";
import { QStashPublisher } from "./infra/qstash-publisher.ts";
import { QStashSignatureVerifier } from "./infra/qstash-verifier.ts";

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);

const app = createApp(
  {
    publicBaseUrl: config.PUBLIC_BASE_URL,
    debugEndpoints: config.DEBUG_ENDPOINTS,
    logger,
    publisher: new QStashPublisher(
      createQStashClient({ baseUrl: config.QSTASH_URL, token: config.QSTASH_TOKEN }),
      {
        publicBaseUrl: config.PUBLIC_BASE_URL,
        delaySeconds: config.WELCOME_DELAY_SECONDS,
        retries: config.QSTASH_RETRIES,
        retryDelay: config.QSTASH_RETRY_DELAY,
      },
    ),
    verifier: new QStashSignatureVerifier(
      createQStashReceiver({
        currentSigningKey: config.QSTASH_CURRENT_SIGNING_KEY,
        nextSigningKey: config.QSTASH_NEXT_SIGNING_KEY,
      }),
    ),
    mailer: new FakeMailer(),
    now: () => new Date(),
    sleep: (ms) => sleep(ms).then(() => undefined),
  },
  { welcomeDelaySeconds: config.WELCOME_DELAY_SECONDS },
);

const server = app.listen(config.PORT, (error) => {
  if (error) {
    throw error;
  }
  logger.info(
    { event: LOG_EVENTS.SERVER_LISTENING, port: config.PORT },
    LOG_EVENTS.SERVER_LISTENING,
  );
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    logger.info({ event: LOG_EVENTS.SERVER_STOPPING, signal }, LOG_EVENTS.SERVER_STOPPING);
    server.close(() => process.exit(0));
  });
}
