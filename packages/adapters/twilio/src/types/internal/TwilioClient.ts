import type { Twilio } from "twilio";

type Options = Parameters<Twilio["messages"]["create"]>[0];

/** The part of the SDK that sends. The one of the SDK has a second form with a callback, and TypeScript looks only at the last. */
export type TwilioClient = {
  messages: { create: (options: Options) => Promise<{ sid: string }> };
};
