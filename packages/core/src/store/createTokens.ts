import type { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createTokens = ({
  tokens,
  lock,
  check,
}: Session): StoreTransaction["tokens"] => ({
  take: async (link) => {
    await lock(`tokens ${link.person}`);

    const known = tokens
      .list(`person ${link.person}`)
      .find(
        ({ name, channel }) => name === link.name && channel === link.channel,
      );

    if (known !== undefined) {
      return known.token;
    }

    tokens.write(link.token, link);

    return link.token;
  },
  read: async (token) => {
    check();

    const link = tokens.read(token);

    if (link === null) {
      return null;
    }

    const { person, name, channel } = link;

    return { person, name, channel };
  },
});
