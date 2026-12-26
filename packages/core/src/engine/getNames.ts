import type { AppImplementation } from "src/types/internal/AppImplementation";

/** The name of today first, and then the ones it had before, the latest first. */
export const getNames = (
  { renamed }: Pick<AppImplementation, "renamed">,
  name: string,
): [string, ...string[]] => [
  name,
  ...[...renamed].flatMap(([old, today]) => {
    if (today !== name) {
      return [];
    }

    return [old];
  }),
];
