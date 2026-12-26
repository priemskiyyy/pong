import type { InboxItem } from "@priemskiyyy/pong";

/** What the server knows of an inbox. `person` stands for whoever it belongs to. */
export type InboxPage = {
  person: string;
  items: InboxItem[];
  unseen: { count: number };
  more: boolean;
};
