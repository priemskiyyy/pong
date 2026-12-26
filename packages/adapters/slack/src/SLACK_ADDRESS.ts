import type { StandardSchema } from "@priemskiyyy/pong";

/** The id of a channel, or of a person for a direct message. Only Slack knows whether it exists. */
export const SLACK_ADDRESS: StandardSchema<string> = {
  "~standard": {
    version: 1,
    vendor: "pong",
    validate: (value) => {
      if (typeof value === "string" && value.trim() !== "") {
        return { value };
      }

      return { issues: [{ message: "This is no channel of Slack" }] };
    },
  },
};
