/** The form in which a channel wants its content. */
export type ContentOf<Target> = Target extends {
  "~pong": { types?: { content: infer Content } | undefined };
}
  ? Content
  : never;
