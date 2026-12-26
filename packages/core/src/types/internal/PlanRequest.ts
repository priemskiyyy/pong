import type { SendRequest } from "src/types/internal/SendRequest";

/** A send to one person that never happens. */
export type PlanRequest = Pick<
  SendRequest,
  "name" | "input" | "at" | "only"
> & {
  person: string;
};
