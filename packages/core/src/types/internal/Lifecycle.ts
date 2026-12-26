import type { Doubt } from "src/types/internal/Doubt";
import type { Lease } from "src/types/internal/Lease";
import type { Receipt } from "src/types/internal/Receipt";
import type { StoredRequest } from "src/types/internal/StoredRequest";

/** `pending` and `claimed`: certainly not sent. `sending` and `doubtful`: maybe. */
export type Lifecycle =
  | { state: "pending" }
  | { state: "claimed"; lease: Lease }
  | {
      state: "sending";
      lease: Lease;
      request: StoredRequest;
      /** What an earlier attempt with this key left open. */
      doubt: Doubt | null;
    }
  | { state: "doubtful"; request: StoredRequest; doubt: Doubt }
  | {
      state: "done";
      /** When it left, or maybe left. `null` if it certainly did not. */
      left: number | null;
      /** One for each address that a provider took it for. */
      receipts: Receipt[];
      /** When to ask the provider what became of it, or `null` if nobody asks any more. */
      asks: number | null;
    };
