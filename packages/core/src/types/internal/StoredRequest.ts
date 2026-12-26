/** What was handed to a provider, frozen, so that a retry sends exactly the same. */
export type StoredRequest = {
  key: string;
  /** When the provider first heard this key. It remembers it from then on. */
  began: number;
  expires: number;
  /** Address and content as JSON. */
  body: string;
  /** Is `body` sealed, because there is a secret in it? */
  isSealed: boolean;
  /** How many messages it is for the provider: one for each address. */
  seats: number;
  /** What it speaks for, the newest first, and where each was sent. */
  messages: { id: string; trace: string | null }[];
  /** The batch that it is a part of, or `null` if it goes out alone. */
  batch: string | null;
};
