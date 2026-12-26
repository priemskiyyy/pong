import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { Token } from "src/store/Token";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createTokens = ({
  find,
  write,
  lock,
}: SqliteSession): StoreTransaction["tokens"] => ({
  take: async (link) => {
    const { person, name, channel, token } = link;

    await lock(`tokens ${person}`);

    const [known] = find<string>(
      `select value -> 'token' as value from token
      where value ->> 'person' = $person and value ->> 'name' = $name and value ->> 'channel' = $channel`,
      { person, name, channel },
    );

    if (known !== undefined) {
      return known;
    }

    write("token", token, link);

    return token;
  },
  read: async (token) => {
    const [link] = find<Token>("select value from token where id = $token", {
      token,
    });

    if (link === undefined) {
      return null;
    }

    const { person, name, channel } = link;

    return { person, name, channel };
  },
});
