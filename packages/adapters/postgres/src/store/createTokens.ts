import type { StoreTransaction } from "@priemskiyyy/pong";
import { openRow } from "src/rows/openRow";
import { toJson } from "src/rows/toJson";
import type { Query } from "src/types/internal/Query";

export const createTokens = (query: Query): StoreTransaction["tokens"] => ({
  take: async (link) => {
    // Changes nothing about the one that is there, but waits for whoever writes it right now, and answers with it.
    const [row] = await query(
      `insert into pong.token as link
      select * from json_populate_record(null::pong.token, $1::text::json)
      on conflict (person, name, channel) do update set token = link.token
      returning row_to_json(link)::text as row`,
      [toJson(link)],
    );

    return openRow(row).text("token");
  },
  read: async (token) => {
    const [row] = await query(
      `select row_to_json(link)::text as row
      from pong.token as link
      where token = $1::text`,
      [token],
    );

    if (row === undefined) {
      return null;
    }

    const { text } = openRow(row);

    return {
      person: text("person"),
      name: text("name"),
      channel: text("channel"),
    };
  },
});
