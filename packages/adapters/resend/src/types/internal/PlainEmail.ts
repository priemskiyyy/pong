/** An email that can wait in a database. Everything that decides what arrives is in it, so that a retry after a deploy is still the same email. */
export type PlainEmail = {
  from: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  cc?: string[];
  /** In base64. */
  attachments: { name: string; content: string }[];
};
