import type { Confirms } from "src/types/Confirms";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { Opens } from "src/types/Opens";
import type { Outgoing } from "src/types/Outgoing";
import type { Rate } from "src/types/Rate";
import type { Secrets } from "src/types/Secrets";
import type { Shown } from "src/types/Shown";

/** What `channel()` was given, of which nobody knows the exact types any more. */
export type OpenChannelOptions = {
  content: (shown: Shown) => unknown;
  render?: ((content: unknown) => unknown) | undefined;
  send: ChannelImplementation["send"];
  opens?: Opens | undefined;
  secrets?: Secrets | undefined;
  silent?: boolean | undefined;
  inbox?: boolean | undefined;
  idempotent?: string | undefined;
  rate?: { total?: Rate | undefined; address?: Rate | undefined } | undefined;
  batch?:
    | (Omit<NonNullable<ChannelImplementation["batch"]>, "fits"> & {
        fits?: ((message: Outgoing) => unknown) | undefined;
      })
    | undefined;
  confirms?: Confirms | undefined;
};
