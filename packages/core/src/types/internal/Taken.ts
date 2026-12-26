/** What a stand-in took in the place of its provider. */
export type Taken = {
  /** The key of the request. */
  id: string;
  at: Date;
  notification: string;
  address: unknown;
  /** Plain, as the provider would get it. */
  content: unknown;
  /** As the notification wrote it, before the channel rendered it. */
  written: unknown;
};
