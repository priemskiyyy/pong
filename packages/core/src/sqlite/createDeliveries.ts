import { compareRows } from "src/engine/compareRows";
import { createInbox } from "src/sqlite/createInbox";
import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

const STATE = "value ->> '$.lifecycle.state'";
const LEFT = "value ->> '$.lifecycle.left'";
const ASKS = "delivery.value ->> '$.lifecycle.asks'";
const NAME = "value ->> '$.notification.name'";
const KIND = "value ->> '$.notification.kind'";
const WAITS = `${STATE} in ('pending', 'doubtful')`;
const IS_TAKEN = `${STATE} in ('claimed', 'sending')`;
const HAS_ID = "id in (select value from json_each($ids))";
const IS_NAMED = `${NAME} in (select value from json_each($names))`;

/** From a list like `[{ "channel": "push", "names": ["chat.newMessage"] }]`. */
const IS_KNOWN = `exists (
  select 1 from json_each($known) as entry, json_each(entry.value, '$.names') as name
  where entry.value ->> 'channel' = delivery.value ->> 'channel'
    and name.value = delivery.value ->> '$.notification.name'
)`;

export const createDeliveries = (
  session: SqliteSession,
): StoreTransaction["deliveries"] => {
  const { find, write, remove, lock, tryLock } = session;

  const read = (ids: string[]) =>
    find<StoredDelivery>(
      `select value from delivery where ${HAS_ID} order by place`,
      { ids: JSON.stringify(ids) },
    );

  /** Skips what somebody else has locked. */
  const takeFirst = (found: StoredDelivery[]) =>
    found.find(({ id }) => tryLock(`delivery ${id}`)) ?? null;

  const findMinimum = (question: string, values = {}) =>
    find<number | null>(question, values)[0] ?? null;

  return {
    ...createInbox(session),
    write: async (delivery) => {
      await lock(`delivery ${delivery.id}`);
      write("delivery", delivery.id, delivery);
    },
    remove: async (id) => {
      await lock(`delivery ${id}`);
      remove("delivery", id);
    },
    lock: async (ids) => {
      for (const { id } of read(ids).sort(compareRows)) {
        await lock(`delivery ${id}`);
      }

      return read(ids);
    },
    tryLock: async (ids) => read(ids.filter((id) => tryLock(`delivery ${id}`))),
    withMessages: async (ids) =>
      find<StoredDelivery>(
        `select value from delivery
        where exists (
          select 1 from json_each(delivery.value, '$.messages') as member
          where member.value ->> 'id' in (select value from json_each($ids))
        )
        order by place`,
        { ids: JSON.stringify(ids) },
      ),
    inGroup: async ({ names, person, channel, group, after }) =>
      find<StoredDelivery>(
        `select value from delivery
        where ${IS_NAMED} and value ->> 'person' = $person
          and value ->> 'channel' = $channel and value ->> 'group' = $group
          and (${STATE} <> 'done' or ${LEFT} > $after)
        order by place`,
        { names: JSON.stringify(names), person, channel, group, after },
      ),
    withReceipt: async ({ channel, receipt }) => {
      const [found] = find<StoredDelivery>(
        `select value from delivery
        where value ->> 'channel' = $channel
          and exists (
            select 1 from json_each(delivery.value, '$.lifecycle.receipts') as receipt
            where receipt.value ->> 'id' = $receipt
          )
        order by place limit 1`,
        { channel, receipt },
      );

      return found ?? null;
    },
    due: async ({ known: { channel, names }, kinds, now }) =>
      takeFirst(
        find<StoredDelivery>(
          `select value from delivery
          where ${WAITS} and ${IS_NAMED} and value ->> 'channel' = $channel
            and ${KIND} in (select value from json_each($kinds))
            and value ->> 'due' <= $now
          order by case ${KIND} when 'urgent' then 0 when 'activity' then 1 else 2 end,
            value ->> 'due', place`,
          {
            channel,
            names: JSON.stringify(names),
            kinds: JSON.stringify(kinds),
            now,
          },
        ),
      ),
    unknown: async ({ known, before }) =>
      takeFirst(
        find<StoredDelivery>(
          `select value from delivery
          where ${WAITS} and value ->> 'due' <= $before and not ${IS_KNOWN}
            and not exists (
              select 1 from delivery as other
              where other.value ->> 'channel' = delivery.value ->> 'channel'
                and other.value ->> '$.notification.name' = delivery.value ->> '$.notification.name'
                and other.value ->> '$.lifecycle.left' > $before
            )
          order by place`,
          { known: JSON.stringify(known), before },
        ),
      ),
    abandoned: async ({ now }) =>
      takeFirst(
        find<StoredDelivery>(
          `select value from delivery
          where ${IS_TAKEN} and value ->> '$.lifecycle.lease.until' <= $now
          order by place`,
          { now },
        ),
      ),
    unconfirmed: async ({ channel, now, max }) => {
      const found = find<StoredDelivery>(
        `select value from delivery
        where value ->> 'channel' = $channel and ${ASKS} <= $now
        order by ${ASKS}, place`,
        { channel, now },
      );

      return found.filter(({ id }) => tryLock(`delivery ${id}`)).slice(0, max);
    },
    next: async ({ known }) => ({
      known: find<{ channel: string; due: number }>(
        `select json_object('channel', value ->> 'channel', 'due', min(value ->> 'due')) as value
        from delivery where ${WAITS} and ${IS_KNOWN}
        group by value ->> 'channel'`,
        { known: JSON.stringify(known) },
      ),
      unknown: findMinimum(
        `select min(value ->> 'due') as value from delivery
        where ${WAITS} and not ${IS_KNOWN}`,
        { known: JSON.stringify(known) },
      ),
      lease: findMinimum(
        `select min(value ->> '$.lifecycle.lease.until') as value from delivery
        where ${IS_TAKEN}`,
      ),
      asks: find<{ channel: string; due: number }>(
        `select json_object('channel', value ->> 'channel', 'due', min(${ASKS})) as value
        from delivery
        where ${ASKS} is not null
          and value ->> 'channel' in (select value ->> 'channel' from json_each($known))
        group by value ->> 'channel'`,
        { known: JSON.stringify(known) },
      ),
    }),
    inLine: async ({ line, before }) => {
      const standing = `from delivery
        where value ->> '$.waits.line' = $line and ${STATE} in ('pending', 'claimed')`;

      const [first = null] = find<string>(
        `select json_quote(id) as value ${standing} order by value ->> '$.waits.place' limit 1`,
        { line },
      );

      const [ahead = 0] = find<number>(
        `select count(*) as value ${standing}
          and ($before is null or value ->> '$.waits.place' < $before)`,
        { line, before },
      );

      return {
        first,
        last: findMinimum(
          `select max(value ->> '$.waits.place') as value ${standing}`,
          { line },
        ),
        ahead,
      };
    },
    count: async ({ person, channel, after }) => {
      const [count = 0] = find<number>(
        `select count(*) as value from delivery
        where value ->> 'person' = $person and value ->> 'channel' = $channel
          and (${STATE} in ('sending', 'doubtful') or ${LEFT} > $after)`,
        { person, channel, after },
      );

      return count;
    },
  };
};
