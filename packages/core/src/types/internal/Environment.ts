/** What the engine does not decide on its own. A test holds the clock. */
export type Environment = {
  now: () => number;
  ids: { create: () => string };
  /** How long a provider, or our user's own code, may take. In milliseconds. */
  patience: number;
  /** How long a batch waits for somebody whose data takes its time. In milliseconds. */
  boarding: number;
};
