export interface SentEmail {
  signupId: string;
  to: string;
  name: string;
  subject: string;
  messageId: string | null;
  /** 1 for the first delivery attempt that reached the mailer, 2 for the first retry, and so on. */
  attempt: number;
  sentAt: string;
}

export type EmailToSend = Omit<SentEmail, "sentAt">;

export interface Mailer {
  has(signupId: string): boolean;
  send(email: EmailToSend, now: Date): SentEmail;
  list(): SentEmail[];
}
