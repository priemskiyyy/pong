import type { StoreTransaction } from "@priemskiyyy/pong";
import { openRow } from "src/rows/openRow";
import { toBatchLifecycle } from "src/rows/toBatchLifecycle";
import { toJson } from "src/rows/toJson";
import { toTime } from "src/rows/toTime";
import type { Query } from "src/types/internal/Query";

export const createBatches = (query: Query): StoreTransaction["batches"] => ({
  read: async (id) => {
    const [row] = await query(
      `select row_to_json(batch)::text as row from pong.batch where id = $1::text`,
      [id],
    );

    if (row === undefined) {
      return null;
    }

    const opened = openRow(row);

    return {
      id,
      changed: opened.time("changed_at"),
      lifecycle: toBatchLifecycle(opened),
    };
  },
  write: async ({ id, changed, lifecycle }) => {
    await query(
      `insert into pong.batch
      select * from json_populate_record(null::pong.batch, $1::text::json)
      on conflict (id) do update set changed_at = excluded.changed_at, lifecycle = excluded.lifecycle`,
      [toJson({ id, changed_at: toTime(changed), lifecycle })],
    );
  },
  remove: async (id) => {
    await query(`delete from pong.batch where id = $1::text`, [id]);
  },
});
