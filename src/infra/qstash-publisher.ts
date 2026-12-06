import type { Client } from "@upstash/qstash";
import { WELCOME_EMAIL } from "../constants.ts";
import { welcomeDeduplicationId } from "../domain/deduplication.ts";
import { routes, routeUrl } from "../http/routes.ts";
import type { WelcomeEmailJob } from "../types/job.ts";
import type { JobPublisher, PublishResult, QStashSettings } from "../types/queue.ts";

export class QStashPublisher implements JobPublisher {
  readonly #client: Client;
  readonly #settings: QStashSettings;

  constructor(client: Client, settings: QStashSettings) {
    this.#client = client;
    this.#settings = settings;
  }

  async publishWelcomeEmail(job: WelcomeEmailJob): Promise<PublishResult> {
    const { publicBaseUrl, delaySeconds, retries, retryDelay } = this.#settings;
    const response = await this.#client.publishJSON({
      url: routeUrl(publicBaseUrl, routes.welcomeEmail),
      body: job,
      delay: delaySeconds,
      retries,
      deduplicationId: welcomeDeduplicationId(job.email),
      failureCallback: routeUrl(publicBaseUrl, routes.welcomeEmailFailed),
      label: WELCOME_EMAIL.LABEL,
      ...(retryDelay === undefined ? {} : { retryDelay }),
    });
    return { messageId: response.messageId, deduplicated: response.deduplicated ?? false };
  }
}
