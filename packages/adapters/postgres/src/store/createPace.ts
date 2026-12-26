import type { StoreTransaction } from "@priemskiyyy/pong";
import { openRow } from "src/rows/openRow";
import { toJson } from "src/rows/toJson";
import { toTime } from "src/rows/toTime";
import type { Query } from "src/types/internal/Query";

export const createPace = (query: Query): StoreTransaction["pace"] => ({
  read: async (name) => {
    const [row] = await query(
      `select row_to_json(pace)::text as row from pong.pace where name = $1::text`,
      [name],
    );

    if (row === undefined) {
      return { free: 0 };
    }

    return { free: openRow(row).time("free_at") };
  },
  write: async ({ name, free, person }) => {
    await query(
      `insert into pong.pace
      select * from json_populate_record(null::pong.pace, $1::text::json)
      on conflict (name) do update set free_at = excluded.free_at, person = excluded.person`,
      [toJson({ name, free_at: toTime(free), person })],
    );
  },
});
