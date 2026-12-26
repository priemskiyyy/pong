import { hashText } from "src/engine/values/hashText";
import { toStableJson } from "src/engine/values/toStableJson";
import type { Json } from "src/types/internal/Json";

/** Enough to know an address again, and nothing that anybody could write to. */
export const hashAddress = (address: Json) => hashText(toStableJson(address));
