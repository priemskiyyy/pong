import type { Effect } from "effect";
import { Context } from "effect";
import type { Database } from "src/sample/Database";
import type { MessageId } from "src/sample/ids/MessageId";
import type { UserId } from "src/sample/ids/UserId";

type Rows<Table extends "messages" | "rooms" | "users"> = Awaited<
  ReturnType<Database[Table]>
>;

export class Messages extends Context.Service<
  Messages,
  {
    find: (
      ids: Parameters<Database["messages"]>[0],
    ) => Effect.Effect<Rows<"messages">>;
    add: (text: string) => Effect.Effect<Rows<"messages">[number]>;
  }
>()("Messages") {}

export class Rooms extends Context.Service<
  Rooms,
  {
    find: (
      ids: Parameters<Database["rooms"]>[0],
    ) => Effect.Effect<Rows<"rooms">>;
  }
>()("Rooms") {}

export class Users extends Context.Service<
  Users,
  {
    find: (
      ids: Parameters<Database["users"]>[0],
    ) => Effect.Effect<Rows<"users">>;
  }
>()("Users") {}

export class Access extends Context.Service<
  Access,
  {
    canRead: (
      user: { id: UserId },
      message: { id: MessageId },
    ) => Effect.Effect<boolean>;
  }
>()("Access") {}
