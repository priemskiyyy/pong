/** An app can commit while a call in its transaction still runs, because it forgot to wait. Half of a move would be a message that waits, and nobody will send it. So Postgres looks once more at the end, and then nothing of that transaction is written. */
export const WHOLE = [
  `create function pong.refuse_half() returns trigger language plpgsql as $$
  begin
    if exists (
      select from (
        select distinct on (channel) channel, outcome ->> 'status' as status
        from pong.history
        where message = old.message
          and exists (select from pong.message where id = old.message)
        order by channel, place desc
      ) as last
      where status = 'pending'
        and not exists (
          select from pong.delivery_message as link
          join pong.delivery on delivery.id = link.delivery
          where link.message = old.message and delivery.channel = last.channel
        )
    ) then
      raise exception 'pong: this transaction ended before a call of notify in it did, so nothing of it was written. Await every call';
    end if;

    return null;
  end
  $$`,
  `create constraint trigger whole after delete on pong.delivery_message
    deferrable initially deferred
    for each row execute function pong.refuse_half()`,
];
