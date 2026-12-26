import type { AppImplementation } from "src/types/internal/AppImplementation";

/** The name that a notification has today. */
export const getToday = (
  { renamed }: Pick<AppImplementation, "renamed">,
  name: string,
) => renamed.get(name) ?? name;
