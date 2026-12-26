import type { Definition } from "src/types/internal/Definition";

type Fitting<Way> = Way extends {
  "~pong": { types?: infer Inside | undefined };
}
  ? Pick<Inside, keyof Inside & ("content" | "secrets" | "opens")>
  : never;

/** A channel that this Pong does not have, or has with other content, or with another answer about secrets and links. */
export type MissingChannel<Described extends Definition, Channels> =
  | `This Pong has no channel "${Exclude<
      Described["channels"],
      keyof Channels
    > &
      string}"`
  | {
      [Name in keyof Described["uses"] & keyof Channels]: [
        Fitting<Described["uses"][Name]>,
      ] extends [Fitting<Channels[Name]>]
        ? never
        : `"${Name & string}" is another channel here than where this notification was made`;
    }[keyof Described["uses"] & keyof Channels];
