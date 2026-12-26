import type { StoreTransaction } from "@priemskiyyy/pong";
import { toCount } from "src/rows/toCount";
import { toId } from "src/rows/toId";
import { toJson } from "src/rows/toJson";
import { toTime } from "src/rows/toTime";
import { listTexts } from "src/store/listTexts";
import type { Query } from "src/types/internal/Query";

/** Locks the oldest messages that seem to be over, and their deliveries. Whatever somebody else has locked is left out. */
const lockOldest = async (query: Query, before: string, max: number) => {
  const messages = await query(
    `select to_json(id)::text as row
    from pong.message as message
    where data is not null and sent_at < $1::text::timestamptz
      and not exists (
        select from pong.history
        where history.message = message.id and at >= $1::text::timestamptz
      )
      and not exists (
        select from pong.delivery_message as link
        join pong.delivery on delivery.id = link.delivery
        where link.message = message.id and state <> 'done'
      )
    order by sent_at, place
    limit $2::text::int
    for update of message skip locked`,
    [before, `${max}`],
  );

  const ids = messages.map(toId);

  const deliveries = await query(
    `select to_json(id)::text as row
    from pong.delivery
    where id in (
      select delivery from pong.delivery_message where message = any(${listTexts(1)})
    )
    for update skip locked`,
    [toJson(ids)],
  );

  return { messages: ids, deliveries: deliveries.map(toId) };
};

/** Takes back what messages have besides their keys. */
const emptyMessages = async (
  query: Query,
  { now, before, max }: { now: string; before: string; max: number },
) => {
  const locked = await lockOldest(query, before, max);

  // Until the lock was there, somebody else could still write. So this looks again, and only then deletes.
  const [count] = await query(
    `with over as (
      select id from pong.message as message
      where id = any(${listTexts(1)})
        and not exists (
          select from pong.history
          where history.message = message.id and at >= $3::text::timestamptz
        )
        and not exists (
          select from pong.delivery_message as link
          join pong.delivery on delivery.id = link.delivery
          where link.message = message.id and (
            state <> 'done'
            or delivery.id <> all(${listTexts(2)})
          )
        )
    ), emptied as (
      update pong.message set data = null, group_key = null, trace = null, emptied_at = $4::text::timestamptz
      where id in (select id from over)
    ), untold as (
      delete from pong.history where message in (select id from over)
    ), unlinked as (
      delete from pong.delivery_message
      where message in (select id from over)
      returning delivery
    ), kept as (
      select distinct delivery as id from pong.delivery_message
      where delivery in (select delivery from unlinked)
        and message not in (select id from over)
    ), removed as (
      delete from pong.delivery
      where id in (select delivery from unlinked)
        and id not in (select id from kept)
    ), shortened as (
      update pong.delivery set messages = (
        select json_agg(member order by position)
        from json_array_elements(messages) with ordinality as list (member, position)
        where member ->> 'id' not in (select id from over)
      )
      where id in (select id from kept)
    )
    select count(*)::text as row from over`,
    [toJson(locked.messages), toJson(locked.deliveries), before, now],
  );

  return toCount(count);
};

const deleteKeys = async (query: Query, before: string, max: number) => {
  const [count] = await query(
    `with found as (
      select id from pong.message
      where emptied_at < $1::text::timestamptz
      order by emptied_at
      limit $2::text::int
      for update skip locked
    ), removed as (
      delete from pong.message where id in (select id from found)
    )
    select count(*)::text as row from found`,
    [before, `${max}`],
  );

  return toCount(count);
};

const deletePaces = async (query: Query, before: string, max: number) => {
  const [count] = await query(
    `with found as (
      select name from pong.pace
      where free_at < $1::text::timestamptz
      limit $2::text::int
      for update skip locked
    ), removed as (
      delete from pong.pace where name in (select name from found)
    )
    select count(*)::text as row from found`,
    [before, `${max}`],
  );

  return toCount(count);
};

const deleteBatches = async (
  query: Query,
  { before, keys, max }: { before: string; keys: string; max: number },
) => {
  const [count] = await query(
    `with found as (
      select id from pong.batch
      where changed_at < $1::text::timestamptz
        and (lifecycle ->> 'state' not in ('open', 'void') or changed_at < $3::text::timestamptz)
        and not exists (
          select from pong.delivery
          where request ->> 'batch' = batch.id and state in ('sending', 'doubtful')
        )
      limit $2::text::int
      for update of batch skip locked
    ), removed as (
      delete from pong.batch where id in (select id from found)
    )
    select count(*)::text as row from found`,
    [before, `${max}`, keys],
  );

  return toCount(count);
};

export const cleanUp = async (
  query: Query,
  { now, messages, keys, max }: Parameters<StoreTransaction["cleanUp"]>[0],
) => {
  const before = toTime(messages);
  const forgotten = toTime(keys);

  const emptied = await emptyMessages(query, {
    now: toTime(now),
    before,
    max,
  });

  const deleted = await deleteKeys(query, forgotten, max);

  return {
    messages: emptied,
    keys: deleted,
    paces: await deletePaces(query, before, max),
    batches: await deleteBatches(query, { before, keys: forgotten, max }),
  };
};
