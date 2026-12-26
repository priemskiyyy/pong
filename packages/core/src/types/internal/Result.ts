import type { Receipt } from "src/types/internal/Receipt";
import type { Reply } from "src/types/internal/Reply";

/** What came of a request, for all addresses of a person together. */
export type Result =
  | {
      status: "submitted";
      receipts: Receipt[];
      /** How long until its provider can be asked what became of it, or `null` if nobody asks. */
      asks: number | null;
    }
  | Exclude<Reply, { status: "submitted" }>;
