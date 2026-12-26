import { z } from "zod";

/** What a provider said later about a request that it had taken. */
export const Confirmed = z.object({
  event: z.number(),
  request: z.number(),
  status: z.enum([
    "delivered",
    "address-gone",
    "refused",
    "unwanted",
    "complained",
  ]),
});

export type Confirmed = z.infer<typeof Confirmed>;
