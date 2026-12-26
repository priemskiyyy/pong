import { encodeEnvelope } from "@priemskiyyy/chime/protocol";
import type { JsonValue, StandardSchema } from "@priemskiyyy/chime/protocol";
import type { Outgoing } from "@priemskiyyy/pong";

/** Pong has checked the page already, with the schema of the app. */
const CHECKED: StandardSchema<JsonValue> = {
  "~standard": {
    version: 1,
    vendor: "pong",
    validate: (value) => ({ value }),
  },
};

/** What the Chime of the app reads, or `null` if it is more than Chime takes. */
export const writeEnvelope = ({
  key,
  page: { type, data },
  expires,
}: Pick<Outgoing<unknown, unknown, "page">, "key" | "page" | "expires">) => {
  const encoded = encodeEnvelope(
    { [type]: CHECKED },
    // The same message has the same key when it comes again, so the app knows it.
    { type, data, event: { id: key }, expires: { at: expires.getTime() } },
  );

  if (encoded.status === "invalid") {
    return null;
  }

  return encoded.value;
};
