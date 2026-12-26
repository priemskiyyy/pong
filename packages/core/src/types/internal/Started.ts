/** What a worker has begun. */
export type Started = {
  /** While it still looks for more to send with it, or `null` if it goes alone. */
  gathering: Promise<unknown> | null;
  /** Ends when everything is written down. */
  delivering: Promise<void>;
};
