import type { ReactElement } from "react";
import type { Email } from "src/sample/ids/Email";

export type EmailContent = {
  subject: string;
  body: ReactElement;
  from?: string;
  replyTo?: string;
  cc?: Email[];
  attachments?: { name: string; content: Uint8Array }[];
};
