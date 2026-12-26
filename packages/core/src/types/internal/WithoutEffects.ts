import type { Hint } from "src/types/Hint";

/** What was made for the Effect entry answers with an Effect, and only the Pong from there runs one. */
export type WithoutEffects<Values> = {
  [Name in keyof Values]: Values[Name] extends { "~needs": unknown }
    ? Hint<"This answers with an Effect. Take Pong from @priemskiyyy/pong/effect">
    : unknown;
};
