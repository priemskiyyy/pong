import type { Body } from "src/types/internal/Body";
import type { Json } from "src/types/internal/Json";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { Outgoing } from "src/types/Outgoing";

/** One message for each address. The first one has the key of the request, and the others have one of their own that a retry finds again. */
export const toMessages = (
  { key, expires }: Pick<StoredRequest, "key" | "expires">,
  { addresses, ...body }: Body,
): Outgoing<Json, Json>[] =>
  addresses.map((address, index) => ({
    ...body,
    key: index === 0 ? key : `${key}/${index}`,
    address,
    expires: new Date(expires),
  }));
