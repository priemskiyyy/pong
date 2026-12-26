import { MIGRATIONS } from "src/migrations/MIGRATIONS";
import { toCount } from "src/rows/toCount";
import type { Query } from "src/types/internal/Query";

/** Runs what is missing, all of it or nothing. Several servers may start at the same time: one works, and the others wait. */
export const migrate = async (query: Query) => {
  await query(
    `select 'null' as row
    from pg_advisory_xact_lock(hashtextextended('pong migrate', 0))`,
  );

  const [isNew] = await query(
    "select to_json(to_regclass('pong.migration') is null)::text as row",
  );

  // Not `if not exists`: it asks for the right to create, also when there is nothing to do.
  if (isNew === true) {
    await query("create schema if not exists pong");
    await query(
      `create table pong.migration (
        id int primary key,
        ran_at timestamptz not null default now()
      )`,
    );
  }

  const [count] = await query(
    "select count(*)::text as row from pong.migration",
  );

  const done = toCount(count);

  for (const [index, statements] of MIGRATIONS.entries()) {
    if (index < done) {
      continue;
    }

    for (const statement of statements) {
      await query(statement);
    }

    await query("insert into pong.migration (id) values ($1::text::int)", [
      `${index + 1}`,
    ]);
  }
};
