import type { Receipt } from "src/types/internal/Receipt";

/** They want no more of it, whether this one arrived or not. */
export const isComplaint = (said: Receipt["said"]) =>
  said === "complained" || said === "unwanted";
