import type { StoreTransaction } from "@priemskiyyy/pong";
import { toEntry } from "src/rows/toEntry";
import { toJson } from "src/rows/toJson";
import { toTime } from "src/rows/toTime";
import { listTexts } from "src/store/listTexts";
import type { Query } from "src/types/internal/Query";

export const createHistory = (query: Query): StoreTransaction["history"] => ({
  add: async (entries) => {
    await query(
      `insert into pong.history (message, channel, at, outcome)
      select message, channel, at, outcome
      from json_populate_recordset(null::pong.history, $1::text::json)
      with ordinality as entry
      order by ordinality`,
      [
        toJson(
          entries.map(({ at, ...entry }) => ({ ...entry, at: toTime(at) })),
        ),
      ],
    );
  },
  read: async (messages) => {
    const rows = await query(
      `select row_to_json(history)::text as row
      from pong.history
      where message = any(${listTexts(1)})
      order by place`,
      [toJson(messages)],
    );

    return rows.map(toEntry);
  },
});
