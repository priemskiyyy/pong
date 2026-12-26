import type { Effect } from "effect";
import { Context } from "effect";
import type { Missing } from "src/effect/laws/Missing.fixture";

/** Who is there, and where they can be reached. */
export class Directory extends Context.Service<
  Directory,
  {
    find: (
      ids: string[],
    ) => Effect.Effect<{ id: string; name: string }[], Missing>;
    remove: (address: string) => Effect.Effect<void>;
  }
>()("laws/Directory") {}
