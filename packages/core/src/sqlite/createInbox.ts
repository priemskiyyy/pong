import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** What an inbox shows, with the time at which the last message of each was seen. */
const SHOWN = `
  select id, place, value, value ->> '$.lifecycle.left' as left_at, (
    select case when count(*) = count(message.value ->> 'seen') then max(message.value ->> 'seen') end
    from json_each(delivery.value, '$.messages') as member
    join message on message.id = member.value ->> 'id'
  ) as seen
  from delivery
  where value ->> 'person' = $person
    and value ->> 'copy' is not null
    and value ->> '$.lifecycle.left' is not null`;

export const createInbox = ({
  find,
}: SqliteSession): Pick<
  StoreTransaction["deliveries"],
  "inbox" | "unseen"
> => ({
  inbox: async ({ person, before, max }) => {
    const items = find<{ delivery: StoredDelivery; seen: number | null }>(
      `select json_object('delivery', json(value), 'seen', seen) as value
      from (${SHOWN})
      where $before is null or (left_at, place) < (
        select left_at, place from (${SHOWN}) where id = $before
      )
      order by left_at desc, place desc
      limit $max`,
      { person, before, max },
    );

    const [unseen = 0] = find<number>(
      `select count(*) as value from (${SHOWN}) where seen is null`,
      { person },
    );

    return { items, unseen };
  },
  unseen: async ({ person, until }) =>
    find<string>(
      `select json_quote(message.id) as value from message
      where message.value ->> 'seen' is null and exists (
        select 1 from (${SHOWN}) as shown, json_each(shown.value, '$.messages') as member
        where member.value ->> 'id' = message.id
          and ($until is null or (shown.left_at, shown.place) <= (
            select left_at, place from (${SHOWN}) where id = $until
          ))
      )
      order by message.place`,
      { person, until },
    ),
});
