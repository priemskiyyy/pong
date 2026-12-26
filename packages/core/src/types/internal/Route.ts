/** One channel that a message takes. */
export type Route = {
  channel: string;
  /** The channel that has to fail first. */
  unless: string | null;
  due: number;
};
