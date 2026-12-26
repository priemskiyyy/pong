import type { Order } from "src/effect/races/types/Order";
import type { ProviderRequest } from "src/effect/races/types/ProviderRequest";

export type Snapshot = {
  now: number;
  isOver: boolean;
  worker: "open" | "closing" | "closed";
  /** How many rounds of a cron run right now. */
  rounds: number;
  orders: Order[];
  requests: ProviderRequest[];
  /** What `explain` says about every message. */
  found: { id: string; post: string; inbox: string }[];
  /** What nobody expected. */
  troubles: string[];
};
