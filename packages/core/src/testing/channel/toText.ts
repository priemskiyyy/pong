import { toJson } from "src/engine/values/toJson";
import { toStableJson } from "src/engine/values/toStableJson";

/** The same text for the same address, in whatever order its fields come back. */
export const toText = (address: unknown) => toStableJson(toJson(address));
