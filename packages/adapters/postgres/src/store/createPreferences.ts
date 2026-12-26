import type { StoreTransaction } from "@priemskiyyy/pong";
import { openRow } from "src/rows/openRow";
import { toJson } from "src/rows/toJson";
import type { Query } from "src/types/internal/Query";

export const createPreferences = (
  query: Query,
): StoreTransaction["preferences"] => ({
  read: async (person) => {
    const rows = await query(
      `select row_to_json(preference)::text as row
      from pong.preference
      where person = $1::text`,
      [person],
    );

    return rows.map((row) => {
      const { text, flag } = openRow(row);

      return {
        name: text("name"),
        channel: text("channel"),
        wanted: flag("wanted"),
      };
    });
  },
  write: async (preference) => {
    await query(
      `insert into pong.preference
      select * from json_populate_record(null::pong.preference, $1::text::json)
      on conflict (person, name, channel) do update set wanted = excluded.wanted`,
      [toJson(preference)],
    );
  },
});
