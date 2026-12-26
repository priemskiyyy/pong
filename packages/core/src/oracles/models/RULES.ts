import type { NotificationName } from "src/oracles/types/NotificationName";

const HOUR = 60;
const DAY = 24 * HOUR;

/** What the app says about its notifications, in minutes. The numbers of `kind` are those of the table in the skill declare-notifications. */
export const RULES: {
  [Name in NotificationName]: {
    kind: "urgent" | "activity" | "news";
    /** After this time it is useless. */
    lifetime: number;
    /** How long a message may wait for others of its group. */
    window: number;
  };
} = {
  chat: { kind: "activity", lifetime: DAY, window: 5 },
  code: { kind: "urgent", lifetime: 10, window: 0 },
  digest: { kind: "news", lifetime: 3 * DAY, window: 0 },
  reminder: { kind: "activity", lifetime: DAY, window: 0 },
};
