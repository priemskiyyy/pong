import { Effect } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { Notify } from "src/effect/sample/Notify";
import { Messages } from "src/effect/sample/Services";
import type { RoomId } from "src/sample/ids/RoomId";
import type { UserId } from "src/sample/ids/UserId";

export const post = Effect.fn("chat.post")(function* (
  text: string,
  to: { id: UserId },
  room: { id: RoomId },
) {
  const sql = yield* SqlClient;
  const messages = yield* Messages;
  const notify = yield* Notify;

  return yield* sql.withTransaction(
    Effect.gen(function* () {
      const message = yield* messages.add(text);

      yield* notify.chat.newMessage({ to, message, room });

      return message;
    }),
  );
});
