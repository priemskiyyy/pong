import type { StandardSchema } from "src/types/StandardSchema";

/** For a page without parts. This package has no schema library. */
export const EMPTY: StandardSchema<object> = {
  "~standard": {
    version: 1,
    vendor: "pong",
    validate: () => ({ value: {} }),
  },
};
