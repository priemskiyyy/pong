import type { Kind } from "src/types/Kind";

/** One request to a provider, for whoever follows messages through an app. It names nobody, and says nothing of what is in it. */
export type TracedRequest = {
  channel: string;
  /** The batch it is, or `null` if it is for one delivery alone. */
  batch: string | null;
  deliveries: {
    id: string;
    notification: { name: string; kind: Kind };
    /** The messages that it speaks for, the newest first, each with the W3C `traceparent` that it was sent in. */
    messages: { id: string; trace: string | null }[];
    /** How often in a row a provider was busy, or how often nobody knew if it arrived. */
    tries: number;
    /** To how many addresses it goes. */
    seats: number;
  }[];
};
