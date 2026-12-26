import { channel, link, Pong } from "@priemskiyyy/pong";
import type { Store } from "@priemskiyyy/pong";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql as tag } from "drizzle-orm";
import type { Client, Pool, PoolClient } from "pg";
import type { Sql } from "postgres";
import { postgres } from "src/index";
import { z } from "zod";

declare const pool: Pool;
declare const client: Client;
declare const poolClient: PoolClient;
declare const sql: Sql;
declare const overPg: NodePgDatabase;
declare const overPostgresJs: PostgresJsDatabase;

/** The same app on each of the stores. */
const create = <Transaction>(store: Store<Transaction>) => {
  const pong = new Pong({
    store,
    channels: {
      email: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async () => ({ status: "submitted" }),
      }),
    },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { email: id },
        })),
    },
    plugins: [],
    mode: "live",
  });

  const note = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: { email: "now" },
    content: () => ({
      title: "Hello",
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  return pong.serve({ app: { note } }).notify.app;
};

const about = { to: { id: "bob" } };

/** Only a transaction can take a notification with it, so everything else is refused as `tx`. */
export const verifyTransactions = async () => {
  const onPg = create(postgres({ pool }));
  const onPostgresJs = create(postgres({ sql }));
  const onDrizzle = create(postgres({ db: overPg, sql: tag }));
  const onOther = create(postgres({ db: overPostgresJs, sql: tag }));

  await onPg.note(about, { tx: poolClient });
  await onPg.note(about, { tx: client });
  await onPg.note(about, { tx: "none" });
  await sql.begin((tx) => onPostgresJs.note(about, { tx }));
  await overPg.transaction((tx) => onDrizzle.note(about, { tx }));
  await overPostgresJs.transaction((tx) => onOther.note(about, { tx }));

  // @ts-expect-error a pool runs every statement on another connection
  await onPg.note(about, { tx: pool });

  // @ts-expect-error sql runs every statement on another connection
  await onPostgresJs.note(about, { tx: sql });

  // @ts-expect-error db is no transaction
  await onDrizzle.note(about, { tx: overPg });

  // @ts-expect-error db is no transaction, whatever is below it
  await onOther.note(about, { tx: overPostgresJs });

  // @ts-expect-error a store of pg does not take a transaction of Drizzle
  await overPg.transaction((tx) => onPg.note(about, { tx }));

  // @ts-expect-error a store of postgres.js does not take a client of pg
  await onPostgresJs.note(about, { tx: poolClient });

  // @ts-expect-error nobody said if it belongs to a transaction
  await onPg.note(about);
};

/** What the store itself takes. */
export const verifyOptions = () => {
  postgres({ pool, history: "90d" });

  // @ts-expect-error Drizzle writes a statement with its own sql
  postgres({ db: overPg });

  // @ts-expect-error there is nothing to talk to Postgres with
  postgres({});

  // @ts-expect-error a duration is a number and a letter
  postgres({ pool, history: "90 days" });

  // @ts-expect-error a client is one connection, and workers need several
  postgres({ pool: client });
};
