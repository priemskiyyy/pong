import type { Effect } from "effect";
import { Context } from "effect";
import type { Missing } from "src/effect/laws/Missing.fixture";
import type { Permission } from "src/types/internal/Permission";

export class Rooms extends Context.Service<
  Rooms,
  {
    find: (
      ids: string[],
    ) => Effect.Effect<{ id: string; name: string }[], Missing>;
    mayRead: (
      person: string,
      room: string,
    ) => Effect.Effect<Permission, Missing>;
    isOpen: (room: string) => Effect.Effect<boolean, Missing>;
  }
>()("laws/Rooms") {}
