import type { StandardSchema } from "@priemskiyyy/pong";

/** The provider knows better than any pattern whether an address exists. This only notices something that is no address at all. */
export const EMAIL_ADDRESS: StandardSchema<string> = {
  "~standard": {
    version: 1,
    vendor: "pong",
    validate: (value) => {
      if (typeof value === "string" && value.includes("@")) {
        return { value };
      }

      return { issues: [{ message: "This is no email address" }] };
    },
  },
};
