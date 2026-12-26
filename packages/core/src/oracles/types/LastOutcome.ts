import { z } from "zod";

/** What `explain()` says in the end about one message on one channel. */
export const LastOutcome = z.object({
  notification: z.enum(["chat", "code", "digest", "reminder"]),
  person: z.enum(["bob", "ann"]),
  id: z.string(),
  /** 1, or more if the same message was cancelled and sent again. */
  life: z.number(),
  channel: z.enum(["push", "email", "sms"]),
  /** For example "submitted", or "dropped: access". */
  outcome: z.string(),
});

export type LastOutcome = z.infer<typeof LastOutcome>;
