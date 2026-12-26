/** What somebody typed after the command. */
export type Request = {
  words: string[];
  /** The file of the app, or `null` for the usual one. */
  app: string | null;
  json: boolean;
  update: boolean;
  accept: string[];
  port: number | null;
};
