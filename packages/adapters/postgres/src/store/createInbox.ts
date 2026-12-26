import type { StoreTransaction } from "@priemskiyyy/pong";
import { openRow } from "src/rows/openRow";
import { toDelivery } from "src/rows/toDelivery";
import { toId } from "src/rows/toId";
import type { Query } from "src/types/internal/Query";

/** It has a copy, and it left. */
const IS_SHOWN = "copy is not null and left_at is not null";

/** What nobody has seen of all that an inbox shows to this person. Most of an inbox was seen long ago, so it begins with the messages that were not. With `offset 0`, Postgres keeps this order, whatever it guesses. */
const listUnseen = (
  until = "",
) => `select message.id, message.place, shown.id as delivery
  from pong.message
  cross join lateral (
    select delivery.id
    from pong.delivery_message as link
    join pong.delivery on delivery.id = link.delivery
    where link.message = message.id and person = $1::text and ${IS_SHOWN} ${until}
    offset 0
  ) as shown
  where person = $1::text and seen_at is null and data is not null`;

/** That one and what is older. */
const UNTIL = `and ($2::text is null or (left_at, delivery.place) <= (
      select left_at, place from pong.delivery
      where id = $2::text and person = $1::text and ${IS_SHOWN}
    ))`;

export const createInbox = (
  query: Query,
): Pick<StoreTransaction["deliveries"], "inbox" | "unseen"> => ({
  inbox: async ({ person, before, max }) => {
    const [row] = await query(
      `with unseen as (${listUnseen()}), page as (
        select * from pong.delivery
        where person = $1::text and ${IS_SHOWN} and (
          $2::text is null or (left_at, place) < (
            select left_at, place from pong.delivery
            where id = $2::text and person = $1::text and ${IS_SHOWN}
          )
        )
        order by left_at desc, place desc
        limit $3::text::int
      ), item as (
        select page.*, (
          select case when bool_and(message.seen_at is not null) then max(message.seen_at) end
          from pong.delivery_message as link
          join pong.message on message.id = link.message
          where link.delivery = page.id
        ) as seen_at
        from page
      )
      select json_build_object(
        'items', (
          select coalesce(json_agg(item order by left_at desc, place desc), '[]') from item
        ),
        'unseen', (select count(distinct delivery) from unseen)
      )::text as row`,
      [person, before, `${max}`],
    );

    const { list, number } = openRow(row);

    return {
      items: list("items").map((item) => ({
        delivery: toDelivery(item),
        seen: openRow(item).orNull("seen_at", openRow(item).time),
      })),
      unseen: number("unseen"),
    };
  },
  unseen: async ({ person, until }) => {
    const rows = await query(
      `with unseen as (${listUnseen(UNTIL)})
      select to_json(id)::text as row from unseen
      group by id, place
      order by place`,
      [person, until],
    );

    return rows.map(toId);
  },
});
