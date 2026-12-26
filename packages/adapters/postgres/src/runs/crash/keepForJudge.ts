import type { Pool } from "pg";

/** What Pong cleans up is gone, and the judge still has to see it. So the database puts it aside, and also who travelled together. */
export const keepForJudge = async (pool: Pool) => {
  await pool.query(`
    create table cleaned_message (id text primary key, data jsonb not null);
    create table cleaned_history (like pong.history);
    create table forgotten_message (id text primary key, data jsonb not null);
    create table trip (batch text, thing text, primary key (batch, thing));

    create function keep_batch() returns trigger language plpgsql as $$
    begin
      insert into trip
      select new.id, message.data ->> 'thing'
      from json_array_elements_text(new.lifecycle -> 'sealed' -> 'members') as member
      join pong.delivery_message as link on link.delivery = member
      join pong.message on message.id = link.message
      where message.data is not null
      on conflict do nothing;
      return null;
    end $$;

    create trigger keep_batch after insert or update on pong.batch
    for each row when (new.lifecycle ->> 'state' = 'sending')
    execute function keep_batch();

    create function keep_forgotten() returns trigger language plpgsql as $$
    begin
      insert into forgotten_message values (old.id, old.data);
      return null;
    end $$;

    create trigger keep_forgotten after delete on pong.message
    for each row when (old.data is not null)
    execute function keep_forgotten();

    create function keep_message() returns trigger language plpgsql as $$
    begin
      insert into cleaned_message values (old.id, old.data);
      return null;
    end $$;

    create function keep_history() returns trigger language plpgsql as $$
    begin
      insert into cleaned_history select old.*;
      return null;
    end $$;

    create trigger keep after update on pong.message
    for each row when (old.data is not null and new.data is null)
    execute function keep_message();

    create trigger keep after delete on pong.history
    for each row execute function keep_history();
  `);
};
