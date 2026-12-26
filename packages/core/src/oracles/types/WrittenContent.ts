import { z } from "zod";

/** What the app of the oracles writes into every message, so that a provider can say exactly what it got. */
export const WrittenContent = z.object({
  to: z.enum(["bob", "ann"]),
  notification: z.enum(["chat", "code", "digest", "reminder"]),
  ids: z.array(z.string()),
  count: z.number(),
  title: z.string(),
  /** What time it was for whoever wrote it. */
  minute: z.number(),
});

export type WrittenContent = z.infer<typeof WrittenContent>;
