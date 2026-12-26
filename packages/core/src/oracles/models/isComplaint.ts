import type { Confirmed } from "src/oracles/types/Confirmed";

/** They want no more of it. */
export const isComplaint = (status: Confirmed["status"]) =>
  status === "complained" || status === "unwanted";
