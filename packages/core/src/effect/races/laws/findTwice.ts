import type { Snapshot } from "src/effect/races/types/Snapshot";

/** Only a provider that said it was busy is asked again. */
export const findTwice = ({ requests }: Snapshot) => {
  const taken = new Map<string, string>();
  const wrong: string[] = [];

  for (const { id, answer } of requests) {
    if (taken.has(id)) {
      wrong.push(`"${id}" went out again after it was ${taken.get(id)}`);
    }

    if (answer !== "busy") {
      taken.set(id, answer);
    }
  }

  return wrong;
};
