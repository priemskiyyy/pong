import type { StoreTransaction } from "@priemskiyyy/pong";
import { connectPg } from "src/connections/connectPg";
import { postgres } from "src/postgres";
import { createTransaction } from "src/store/createTransaction";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll, beforeAll, expect, test } from "vitest";
import { z } from "zod";

const database = await createDatabase();
const { pool } = database;
const { transaction } = connectPg(pool);

const person = 'user:"bob"';

/** Bob got 5,000 messages in one room, on two channels, and saw all of them but one. A thousand others did the same with ten each. */
beforeAll(async () => {
  await postgres({ pool }).migrate();
  await pool.query(`
    create temporary table sent as
      select 'bob ' || n as id, 'user:"bob"' as person, n < 5000 as is_seen
      from generate_series(1, 5000) as n
      union all
      select n || ' ' || who, 'user:"' || who || '"', n < 10
      from generate_series(1, 10) as n, generate_series(1, 1000) as who;
    insert into pong.message (id, name, person, key, data, sent_at, seen_at)
      select id, 'chat.message', person, id, '{"room":"r"}', now(), case when is_seen then now() end
      from sent order by md5(id);
    insert into pong.delivery (id, name, kind, channel, person, start_at, due_at, wakes, tries, state, left_at, messages, copy)
      select channel || ' ' || id, 'chat.message', 'activity', channel, person, now(), now(), 'time', 0, 'done', now(),
        json_build_array(json_build_object('id', id, 'expires', 1, 'threw', 0, 'stopped', null)),
        case channel when 'inbox' then '{"title":"","text":"","link":"/"}'::json end
      from sent, unnest(array['inbox', 'push']) as channel order by md5(id);
    insert into pong.delivery_message select id, channel || ' ' || id
      from sent, unnest(array['inbox', 'push']) as channel order by md5(id);
    drop table sent;
  `);
  await pool.query("vacuum analyze");
});

afterAll(() => database.end());

const Plan = z.tuple([
  z.object({
    "QUERY PLAN": z.tuple([
      z.object({
        Plan: z.object({
          "Shared Hit Blocks": z.number(),
          "Shared Read Blocks": z.number(),
        }),
      }),
    ]),
  }),
]);

/** How many pages of the database Postgres looks at to answer. */
const countPages = async (
  ask: (transaction: StoreTransaction) => Promise<unknown>,
) => {
  let pages = 0;

  await transaction((query) =>
    ask(
      createTransaction(async (statement, values) => {
        const { rows } = await pool.query(
          `explain (analyze, buffers, format json) ${statement}`,
          values,
        );

        const [{ "QUERY PLAN": plans }] = Plan.parse(rows);
        const [{ Plan: plan }] = plans;

        pages += plan["Shared Hit Blocks"] + plan["Shared Read Blocks"];

        return query(statement, values);
      }),
    ),
  );

  return pages;
};

const questions: {
  name: string;
  ask: (transaction: StoreTransaction) => Promise<unknown>;
}[] = [
  {
    name: "opens the room",
    ask: ({ messages }) =>
      messages.unfinished({
        names: ["chat.message"],
        person,
        data: { room: "r" },
      }),
  },
  {
    name: "opens the inbox",
    ask: ({ deliveries }) =>
      deliveries.inbox({ person, before: null, max: 20 }),
  },
  {
    name: "turns the page",
    ask: ({ deliveries }) =>
      deliveries.inbox({ person, before: "inbox bob 2500", max: 20 }),
  },
  {
    name: "says that all of it is seen",
    ask: ({ deliveries }) => deliveries.unseen({ person, until: null }),
  },
];

test.each(questions)(
  "somebody with 5,000 old messages $name: nobody reads the old ones again",
  async ({ ask }) => {
    expect(await countPages(ask)).toBeLessThan(300);
  },
);
