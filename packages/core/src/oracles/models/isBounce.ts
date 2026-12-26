import type { Confirmed } from "src/oracles/types/Confirmed";

/** It did not arrive. */
export const isBounce = (status: Confirmed["status"]) =>
  status === "refused" || status === "address-gone" || status === "unwanted";
