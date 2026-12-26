import type { Effect } from "effect";
import { Context } from "effect";
import type { Missing } from "src/effect/laws/Missing.fixture";

/** Somebody else writes what a channel says. */
export class Words extends Context.Service<
  Words,
  { greet: (name: string) => Effect.Effect<string, Missing> }
>()("laws/Words") {}
