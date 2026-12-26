import type { Receipt } from "src/types/internal/Receipt";

/** It did not arrive, whatever a provider said before or says after that. */
export const isBounce = (said: Receipt["said"]) =>
  said === "address-gone" || said === "refused" || said === "unwanted";
