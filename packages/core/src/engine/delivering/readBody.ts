import { getVault } from "src/engine/getVault";
import { isRecord } from "src/engine/values/isRecord";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Body } from "src/types/internal/Body";
import type { StoredRequest } from "src/types/internal/StoredRequest";

const isBody = (value: unknown): value is Body =>
  isRecord(value) &&
  Array.isArray(value.addresses) &&
  value.addresses.length > 0 &&
  "content" in value;

/** What a retry has to repeat, as it was written down the first time. */
export const readBody = async (
  app: AppImplementation,
  { body, isSealed }: Pick<StoredRequest, "body" | "isSealed">,
): Promise<Body> => {
  const plain = isSealed ? await getVault(app).open(body) : body;
  const parsed: unknown = JSON.parse(plain);

  if (!isBody(parsed)) {
    throw new TypeError(
      "open of secrets() returned something else than it got",
    );
  }

  return parsed;
};
