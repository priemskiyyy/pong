import type { Pool } from "pg";

/** Rows that lost what they belong to. There is never one, not even for a moment. */
const HALVES = {
  "a link without its delivery": `select from pong.delivery_message as link
    where not exists (select from pong.delivery where id = link.delivery)`,
  "a link without its message": `select from pong.delivery_message as link
    where not exists (select from pong.message where id = link.message)`,
  "a delivery that nobody can find by its message": `select
    from pong.delivery, json_array_elements(messages) as member
    where not exists (
      select from pong.delivery_message as link
      where link.delivery = delivery.id and link.message = member ->> 'id'
    )`,
  "a message that is found by a delivery without it": `select
    from pong.delivery_message as link
    join pong.delivery on delivery.id = link.delivery
    where not exists (
      select from json_array_elements(messages) as member
      where member ->> 'id' = link.message
    )`,
  "a history without its message": `select from pong.history
    where not exists (select from pong.message where id = history.message)`,
  "a message without a history": `select from pong.message
    where data is not null
      and not exists (select from pong.history where message = message.id)`,
  "a message that waits, and nobody will send it": `select
    from (
      select distinct on (message, channel) message, channel, outcome
      from pong.history order by message, channel, place desc
    ) as last
    where outcome ->> 'status' = 'pending'
      and not exists (
        select from pong.delivery_message as link
        join pong.delivery on delivery.id = link.delivery
        where link.message = last.message and delivery.channel = last.channel
      )`,
};

/** What is wrong in the tables, and how often. */
export const countHalves = async (pool: Pool) => {
  const found: { [what: string]: number } = {};

  for (const [what, question] of Object.entries(HALVES)) {
    const { rowCount } = await pool.query(question);

    if (rowCount !== null && rowCount > 0) {
      found[what] = rowCount;
    }
  }

  return found;
};
