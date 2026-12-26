import type { StoreTransaction } from "@priemskiyyy/pong";
import { fromDelivery } from "src/rows/fromDelivery";
import { openRow } from "src/rows/openRow";
import { toCount } from "src/rows/toCount";
import { toJson } from "src/rows/toJson";
import { toTime } from "src/rows/toTime";
import { createFinder } from "src/store/createFinder";
import { createInbox } from "src/store/createInbox";
import { createQueue } from "src/store/createQueue";
import { listTexts } from "src/store/listTexts";
import type { Query } from "src/types/internal/Query";

const COLUMNS = [
  "name",
  "kind",
  "channel",
  "person",
  "group_key",
  "unless_channel",
  "start_at",
  "due_at",
  "wakes",
  "line",
  "line_place",
  "tries",
  "state",
  "lease_id",
  "lease_until",
  "request",
  "doubt",
  "left_at",
  "receipts",
  "asks_at",
  "messages",
  "copy",
].join(", ");

export const createDeliveries = (
  query: Query,
): StoreTransaction["deliveries"] => {
  const { findAll, findOne } = createFinder(query);

  return {
    ...createInbox(query),
    ...createQueue(query),
    write: async (delivery) => {
      await query(
        `with written as (
          insert into pong.delivery (id, ${COLUMNS})
          select id, ${COLUMNS}
          from json_populate_record(null::pong.delivery, $1::text::json)
          on conflict (id) do update set (${COLUMNS}) = row(${COLUMNS.replaceAll(/\w+/g, "excluded.$&")})
        ), member as (
          select value ->> 'id' as message
          from json_array_elements($1::text::json -> 'messages')
        ), unlinked as (
          delete from pong.delivery_message
          where delivery = $2::text and message not in (select message from member)
        )
        insert into pong.delivery_message (message, delivery)
        select message, $2::text from member
        on conflict do nothing`,
        [toJson(fromDelivery(delivery)), delivery.id],
      );
    },
    remove: async (id) => {
      await query(
        `with removed as (delete from pong.delivery where id = $1::text)
        delete from pong.delivery_message where delivery = $1::text`,
        [id],
      );
    },
    lock: (ids) =>
      findAll(
        `with locked as (
          select * from pong.delivery
          where id = any(${listTexts(1)})
          order by person collate "C", id collate "C"
          for update
        )
        select row_to_json(locked)::text as row from locked order by place`,
        [toJson(ids)],
      ),
    tryLock: (ids) =>
      findAll(
        `with locked as (
          select * from pong.delivery
          where id = any(${listTexts(1)})
          for update skip locked
        )
        select row_to_json(locked)::text as row from locked order by place`,
        [toJson(ids)],
      ),
    withMessages: (messages) =>
      findAll(
        `select row_to_json(delivery)::text as row
        from pong.delivery
        where id in (
          select delivery from pong.delivery_message
          where message = any(${listTexts(1)})
        )
        order by place`,
        [toJson(messages)],
      ),
    inGroup: ({ names, person, channel, group, after }) =>
      findAll(
        `select row_to_json(delivery)::text as row
        from pong.delivery
        where person = $1::text and group_key = $2::text and channel = $3::text
          and name = any(${listTexts(4)})
          and (state <> 'done' or left_at > $5::text::timestamptz)
        order by place`,
        [person, group, channel, toJson(names), toTime(after)],
      ),
    withReceipt: ({ channel, receipt }) =>
      findOne(
        `select row_to_json(delivery)::text as row
        from pong.delivery
        where channel = $1::text
          and jsonb_path_query_array(receipts, '$[*].id') @> jsonb_build_array($2::text)
        order by place
        limit 1`,
        [channel, receipt],
      ),
    inLine: async ({ line, before }) => {
      const [row] = await query(
        `with standing as (
          select id, line_place from pong.delivery
          where line = $1::text and state in ('pending', 'claimed')
        )
        select json_build_object(
          'first', (select id from standing order by line_place limit 1),
          'last', max(line_place),
          'ahead', count(*) filter (where $2::text is null or line_place < $2::text::bigint)
        )::text as row
        from standing`,
        [line, before === null ? null : `${before}`],
      );

      const { text, number, orNull } = openRow(row);

      return {
        first: orNull("first", text),
        last: orNull("last", number),
        ahead: number("ahead"),
      };
    },
    count: async ({ person, channel, after }) => {
      const [count] = await query(
        `select count(*)::text as row
        from pong.delivery
        where person = $1::text and channel = $2::text
          and (state in ('sending', 'doubtful') or left_at > $3::text::timestamptz)`,
        [person, channel, toTime(after)],
      );

      return toCount(count);
    },
  };
};
