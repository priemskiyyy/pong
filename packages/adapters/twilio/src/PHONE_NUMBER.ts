import type { StandardSchema } from "@priemskiyyy/pong";
import { isPhoneNumber } from "src/isPhoneNumber";

export const PHONE_NUMBER: StandardSchema<string> = {
  "~standard": {
    version: 1,
    vendor: "pong",
    validate: (value) => {
      if (isPhoneNumber(value)) {
        return { value };
      }

      return {
        issues: [
          { message: "This is no phone number with a + and its country" },
        ],
      };
    },
  },
};
