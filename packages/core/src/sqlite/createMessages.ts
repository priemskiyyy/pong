import { toStableJson } from "src/engine/values/toStableJson";
import { parseRow } from "src/sqlite/parseRow";
import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { JsonObject } from "src/types/internal/JsonObject";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

const ORDER = "order by place";

const IS_NAMED =
  "($names is null or value ->> 'name' in (select value from json_each($names)))";

const IS_FOR = "($person is null or value ->> 'person' = $person)";

/** One of its deliveries never left. */
const HAS_OPEN = `exists (
  select 1 from delivery, json_each(delivery.value, '$.messages') as member
  where member.value ->> 'id' = message.id
    and delivery.value ->> '$.lifecycle.left' is null
)`;

type Which = Parameters<StoreTransaction["messages"]["find"]>[0];

const toRow = ({ data, ...message }: StoredMessage) => ({
  ...message,
  // With its fields in order, two that are the same are the same text.
  data: data === null ? null : parseRow<JsonObject>(toStableJson(data)),
});

export const createMessages = ({
  find,
  write,
  lock,
}: SqliteSession): StoreTransaction["messages"] => {
  const read = (ids: string[]) =>
    find<StoredMessage>(
      `select value from message where id in (select value from json_each($ids)) ${ORDER}`,
      { ids: JSON.stringify(ids) },
    );

  const findAll = ({ names, person, data }: Which, condition = "true") =>
    find<StoredMessage>(
      `select value from message
      where ${IS_NAMED} and ${IS_FOR} and ${condition}
        and value ->> 'data' is not null
        and not exists (
          select 1 from json_each($data) as field
          where message.value -> ('$.data."' || field.key || '"')
            is not json($data) -> ('$."' || field.key || '"')
        )
      ${ORDER}`,
      {
        names: names === null ? null : JSON.stringify(names),
        person,
        data: toStableJson(data),
      },
    );

  return {
    insert: async (message) => write("message", message.id, toRow(message)),
    change: async (id, change) => {
      await lock(`message ${id}`);

      for (const message of read([id])) {
        write("message", id, toRow({ ...message, ...change }));
      }
    },
    read: async (ids) => read(ids),
    withKey: async ({ names, person, key }) => {
      const findOne = () =>
        find<StoredMessage>(
          `select value from message
          where ${IS_NAMED} and ${IS_FOR} and value ->> 'key' = $key
          ${ORDER} limit 1`,
          { names: JSON.stringify(names), person, key },
        );

      for (const { id } of findOne()) {
        await lock(`message ${id}`);
      }

      const [message] = findOne();

      return message ?? null;
    },
    find: async (which) => findAll(which),
    unfinished: async (which) =>
      findAll(which, `(value ->> 'seen' is null or ${HAS_OPEN})`),
    count: async ({ names, person, after }) => {
      const [count = 0] = find<number>(
        `select count(*) as value from message
        where ${IS_NAMED} and ${IS_FOR} and value ->> 'sent' > $after`,
        { names: JSON.stringify(names), person, after },
      );

      return count;
    },
  };
};
