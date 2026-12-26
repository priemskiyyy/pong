import type { StoredMessage, StoreTransaction } from "@priemskiyyy/pong";
import { toCount } from "src/rows/toCount";
import { toJson } from "src/rows/toJson";
import { toMessage } from "src/rows/toMessage";
import { toTime } from "src/rows/toTime";
import { toTimeOrNull } from "src/rows/toTimeOrNull";
import { listTexts } from "src/store/listTexts";
import type { Query } from "src/types/internal/Query";

type Change = Parameters<StoreTransaction["messages"]["change"]>[1];

/** Leaves out what does not change. */
const fromChange = ({ key, data, group, seen, trace }: Change) => ({
  ...(key !== undefined && { key }),
  ...(data !== undefined && { data }),
  ...(group !== undefined && { group_key: group }),
  ...(seen !== undefined && { seen_at: toTimeOrNull(seen) }),
  ...(trace !== undefined && { trace }),
});

const fromMessage = ({
  id,
  name,
  person,
  key,
  data,
  group,
  sent,
  seen,
  trace,
}: StoredMessage) => ({
  id,
  name,
  person,
  key,
  data,
  group_key: group,
  sent_at: toTime(sent),
  seen_at: toTimeOrNull(seen),
  trace,
});

type Which = Parameters<StoreTransaction["messages"]["find"]>[0];

/** The index finds what has at least this data. A field has to be exactly the same. */
const IS_MEANT = `($1::text is null or name = any(${listTexts(1)}))
  and ($2::text is null or person = $2::text)
  and data @> $3::text::jsonb
  and not exists (
    select from jsonb_each($3::text::jsonb) as field
    where data -> field.key is distinct from field.value
  )`;

const listWhich = ({ names, person, data }: Which) => [
  names === null ? null : toJson(names),
  person,
  toJson(data),
];

export const createMessages = (query: Query): StoreTransaction["messages"] => ({
  insert: async (message) => {
    await query(
      `insert into pong.message (id, name, person, key, data, group_key, sent_at, seen_at, trace)
      select id, name, person, key, data, group_key, sent_at, seen_at, trace
      from json_populate_record(null::pong.message, $1::text::json)`,
      [toJson(fromMessage(message))],
    );
  },
  change: async (id, change) => {
    // A column that the JSON does not name keeps what is there, also what somebody wrote a moment ago.
    await query(
      `update pong.message as message
      set (key, data, group_key, seen_at, trace) = (
        select key, data, group_key, seen_at, trace
        from json_populate_record(message, $2::text::json)
      )
      where id = $1::text`,
      [id, toJson(fromChange(change))],
    );
  },
  read: async (ids) => {
    const rows = await query(
      `select row_to_json(message)::text as row
      from pong.message
      where id = any(${listTexts(1)})
      order by place`,
      [toJson(ids)],
    );

    return rows.map(toMessage);
  },
  withKey: async ({ names, person, key }) => {
    const [row] = await query(
      `select row_to_json(found)::text as row
      from (
        select * from pong.message
        where name = any(${listTexts(1)}) and person = $2::text and key = $3::text
        order by place
        limit 1
        for update
      ) as found`,
      [toJson(names), person, key],
    );

    if (row === undefined) {
      return null;
    }

    return toMessage(row);
  },
  find: async (which) => {
    const rows = await query(
      `select row_to_json(message)::text as row
      from pong.message
      where ${IS_MEANT}
      order by place`,
      listWhich(which),
    );

    return rows.map(toMessage);
  },
  unfinished: async (which) => {
    // Two questions with an index each, so that it never looks at what is finished.
    const rows = await query(
      `with unfinished as (
        select * from pong.message
        where seen_at is null and data is not null and ${IS_MEANT}
        union
        select * from pong.message
        where ${IS_MEANT} and id in (
          select link.message
          from pong.delivery
          join pong.delivery_message as link on link.delivery = delivery.id
          where left_at is null and ($2::text is null or person = $2::text)
        )
      )
      select row_to_json(unfinished)::text as row from unfinished order by place`,
      listWhich(which),
    );

    return rows.map(toMessage);
  },
  count: async ({ names, person, after }) => {
    const [count] = await query(
      `select count(*)::text as row
      from pong.message
      where name = any(${listTexts(1)}) and person = $2::text and sent_at > $3::text::timestamptz`,
      [toJson(names), person, toTime(after)],
    );

    return toCount(count);
  },
});
