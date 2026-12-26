import type { Hint } from "src/types/Hint";
import type { Link } from "src/types/Link";
import type { Page } from "src/types/Page";

type PageOnly<Channels, Names extends PropertyKey> = {
  [Name in Names & keyof Channels]: Channels[Name] extends {
    "~pong": { types?: { opens: infer Opening } | undefined };
  }
    ? "page" extends Opening
      ? Name
      : never
    : never;
}[Names & keyof Channels];

/** Any link, unless one of the channels can only open a page of the app, or nobody knows if it can. */
export type OpensOf<Channels, Names extends PropertyKey> = [
  PageOnly<Channels, Names>,
] extends [never]
  ? Page | Link
  : | Page
    | Hint<`"${PageOnly<Channels, Names> & string}" can only open a page of the app, not a link()`>;
