import { toStableJson } from "src/engine/values/toStableJson";
import { hasLeft } from "src/store/hasLeft";
import type { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createMessages = (
  session: Session,
): StoreTransaction["messages"] => {
  const { messages, deliveries, lock, check } = session;

  const list = ({
    names,
    person,
  }: {
    names: string[] | null;
    person: string | null;
  }) => {
    check();

    if (person !== null) {
      return messages
        .list(`person ${person}`)
        .filter(({ name }) => names === null || names.includes(name));
    }

    if (names === null) {
      return messages.list("all");
    }

    return messages.list(...names.map((name) => `name ${name}`));
  };

  const find: StoreTransaction["messages"]["find"] = async ({
    data,
    ...which
  }) => {
    const fields = Object.entries(data);

    return list(which).filter(
      (message) =>
        message.data !== null &&
        fields.every(([field, value]) => {
          const stored = message.data?.[field];

          return (
            stored !== undefined && toStableJson(stored) === toStableJson(value)
          );
        }),
    );
  };

  return {
    find,
    insert: async (message) => {
      check();
      messages.write(message.id, message);
    },
    change: async (id, change) => {
      await lock(`message ${id}`);

      const message = messages.read(id);

      if (message !== null) {
        messages.write(id, { ...message, ...change });
      }
    },
    read: async (ids) => {
      check();

      return messages.pick(ids);
    },
    withKey: async ({ names, person, key }) => {
      const find = () =>
        list({ names, person }).find((message) => message.key === key) ?? null;

      const found = find();

      if (found === null) {
        return null;
      }

      await lock(`message ${found.id}`);

      return find();
    },
    unfinished: async (which) => {
      const found = await find(which);

      return found.filter(
        ({ id, seen }) =>
          seen === null ||
          deliveries
            .list(`message ${id}`)
            .some((delivery) => !hasLeft(delivery)),
      );
    },
    count: async ({ after, ...which }) =>
      list(which).filter(({ sent }) => sent > after).length,
  };
};
