import type { Choice } from "src/development/preview/types/Choice";

type Wanted = { notification?: string; person?: number; example?: number };

/** Which boxes had a tick. */
const setWants = (search: URLSearchParams, wants: Map<string, boolean>) => {
  search.set("asked", "1");

  for (const [channel, isWanted] of wants) {
    if (isWanted) {
      search.append("wants", channel);
    }
  }
};

/** The address of the same view with something else in it. */
export const getAddress = (
  { name, person, occasion, clock, wants }: Choice,
  { notification = name, ...wanted }: Wanted,
) => {
  const search = new URLSearchParams({
    notification,
    person: `${wanted.person ?? person.index}`,
    time: clock,
  });

  // Another notification has other examples and other channels.
  if (notification === name) {
    search.set("example", `${wanted.example ?? occasion.index}`);
  }

  if (notification === name && wants !== null) {
    setWants(search, wants);
  }

  return `/?${search}`;
};
