import { z } from "zod";

/** What `notify` answered to one "sent" event. */
export const SendAnswer = z.object({ event: z.number(), status: z.string() });

export type SendAnswer = z.infer<typeof SendAnswer>;
