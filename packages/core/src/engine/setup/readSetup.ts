import { readWho } from "src/engine/person/readWho";
import { readMemory } from "src/engine/readMemory";
import { refuse } from "src/engine/setup/refuse";
import { HOUR } from "src/engine/time/HOUR";
import type { Channel } from "src/types/Channel";
import type { Development } from "src/types/Development";
import type { AnyPlugin } from "src/types/internal/AnyPlugin";
import type { Setup } from "src/types/internal/Setup";
import type { Store } from "src/types/Store";

type Options = {
  channels: { [name: string]: Channel };
  plugins: AnyPlugin[];
  mode: "live" | { only: object[] } | Development;
};

/** Who gets something: everybody, only these, or nobody at all. */
const readMode = (
  mode: Options["mode"],
): Pick<Setup, "only" | "development"> => {
  if (mode === "live") {
    return { only: null, development: null };
  }

  if ("~pong" in mode) {
    return { only: null, development: mode };
  }

  return {
    only: mode.only.map(readWho).map(({ person }) => person),
    development: null,
  };
};

/** Reads what `new Pong()` was given. Which people and transactions they are, only the types know. */
export function readSetup<Transaction, Ids extends unknown[]>(
  options: Options & {
    store: Store<Transaction>;
    people: { [who: string]: (ids: Ids) => unknown };
  },
): Setup;

export function readSetup({
  store,
  channels,
  people,
  plugins,
  mode,
}: Options & {
  store: Store<unknown>;
  people: { [who: string]: (ids: unknown[]) => unknown };
}): Setup {
  const names = plugins.map((plugin) => plugin["~pong"].name);
  const twice = names.find((name, index) => names.indexOf(name) !== index);

  if (twice !== undefined) {
    return refuse(`Two plugins have the name "${twice}"`);
  }

  const [one, two] = plugins.filter(
    (plugin) => plugin["~pong"].implementation.tracing !== null,
  );

  // Only one trace is stored with a message.
  if (one !== undefined && two !== undefined) {
    return refuse(
      `Two plugins follow messages: "${one["~pong"].name}" and "${two["~pong"].name}"`,
    );
  }

  const memory = readMemory(store["~pong"]);

  // By what others have sent lately, a worker sees that another version is still there.
  if (memory.messages < HOUR) {
    return refuse("The history of this store is shorter than an hour");
  }

  const counting = plugins.find(
    (plugin) => (plugin["~pong"].implementation.counts ?? 0) > memory.messages,
  );

  if (counting !== undefined) {
    return refuse(
      `${counting["~pong"].name}() counts longer than the history of the store`,
    );
  }

  // The key of a person in the store is `kind:id`.
  const mixed = Object.keys(people).find((who) => who.includes(":"));

  if (mixed !== undefined) {
    return refuse(
      `A kind of person cannot have a colon in its name: "${mixed}"`,
    );
  }

  return {
    store: store["~pong"],
    channels: new Map(
      Object.entries(channels).map(([name, channel]) => [
        name,
        channel["~pong"].implementation,
      ]),
    ),
    people: new Map(Object.entries(people)),
    plugins: plugins.map((plugin) => ({
      name: plugin["~pong"].name,
      ...plugin["~pong"].implementation,
    })),
    ...readMode(mode),
  };
}
