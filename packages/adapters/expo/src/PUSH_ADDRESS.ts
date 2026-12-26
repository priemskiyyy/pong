import type { StandardSchema } from "@priemskiyyy/pong";
import { isRecord } from "src/isRecord";
import type { PushAddress } from "src/types/PushAddress";

const isAddress = (value: unknown): value is PushAddress =>
  isRecord(value) && typeof value.token === "string";

export const PUSH_ADDRESS: StandardSchema<PushAddress> = {
  "~standard": {
    version: 1,
    vendor: "pong",
    validate: (value) => {
      if (isAddress(value)) {
        return { value };
      }

      return { issues: [{ message: "This is no phone" }] };
    },
  },
};
