import { WrittenContent } from "src/oracles/types/WrittenContent";
import { z } from "zod";

/** What a provider was asked, as the provider sees it, and what it said. */
export const ProviderRequest = WrittenContent.extend({
  /** Its place among all requests. The provider uses it as the id of the message, too. */
  number: z.number(),
  /** During which event it was asked, and in which minute. */
  event: z.number(),
  time: z.number(),
  channel: z.enum(["push", "email", "sms"]),
  address: z.string(),
  key: z.string(),
  /** The minute after which it is useless. */
  expires: z.number(),
  /** Everything that the person would read. */
  text: z.string(),
  answer: z.enum([
    "submitted",
    "refused",
    "address-gone",
    "unwanted",
    "busy",
    "timeout",
    "crash",
  ]),
});

export type ProviderRequest = z.infer<typeof ProviderRequest>;
