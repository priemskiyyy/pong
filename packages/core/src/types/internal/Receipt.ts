import type { Confirmation } from "src/types/Confirmation";

/** What is known about one address of a delivery that was handed over. */
export type Receipt = {
  /** The id at the provider, or `null` if it gave none. */
  id: string | null;
  /** Its hash. The address itself leaves the database with the request. */
  address: string;
  /** What the provider said so far, or `null` if it may still say something. `nothing`: it never will. */
  said: Confirmation["status"] | "nothing" | null;
};
