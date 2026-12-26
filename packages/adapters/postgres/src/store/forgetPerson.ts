import { openRow } from "src/rows/openRow";
import { toId } from "src/rows/toId";
import { toJson } from "src/rows/toJson";
import { listTexts } from "src/store/listTexts";
import type { Query } from "src/types/internal/Query";

/** Messages first, and then deliveries, both in the order in which everybody locks them. */
const lockAll = async (query: Query, person: string, wait: "" | "nowait") => {
  const lock = async (table: "message" | "delivery") => {
    const rows = await query(
      `select to_json(id)::text as row from pong.${table}
      where person = $1::text
      order by id collate "C"
      for update ${wait}`,
      [person],
    );

    return rows.map(toId);
  };

  return {
    messages: await lock("message"),
    deliveries: await lock("delivery"),
  };
};

/** Locks everything about somebody. While this waits, somebody else can write something new about them, so it looks again until nothing is new. Then it has other locks already, so it does not wait any more: if it had to, everything starts again. */
const lockUntilNothingIsNew = async (query: Query, person: string) => {
  let locked = await lockAll(query, person, "");

  for (;;) {
    const found = await lockAll(query, person, "nowait");

    if (
      found.messages.length === locked.messages.length &&
      found.deliveries.length === locked.deliveries.length
    ) {
      return found;
    }

    locked = found;
  }
};

/** Deletes only what it has locked. Whatever comes after that is a new beginning, and stays as a whole. */
export const forgetPerson = async (query: Query, person: string) => {
  const { messages, deliveries } = await lockUntilNothingIsNew(query, person);

  const inBatches = await query(
    `with unlinked as (
      delete from pong.delivery_message where delivery = any(${listTexts(2)})
    ), untold as (
      delete from pong.history where message = any(${listTexts(1)})
    ), removed as (
      delete from pong.delivery where id = any(${listTexts(2)})
      returning id, request ->> 'batch' as batch
    ), emptied as (
      delete from pong.message where id = any(${listTexts(1)})
    )
    select json_build_object('delivery', id, 'batch', batch)::text as row
    from removed where batch is not null`,
    [toJson(messages), toJson(deliveries)],
  );

  for (const table of ["preference", "token", "pace"]) {
    await query(`delete from pong.${table} where person = $1::text`, [person]);
  }

  return inBatches.map((row) => {
    const { text } = openRow(row);

    return { delivery: text("delivery"), batch: text("batch") };
  });
};
