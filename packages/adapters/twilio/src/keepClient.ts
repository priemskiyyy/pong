import type { TwilioClient } from "src/types/internal/TwilioClient";
import type { TwilioOptions } from "src/types/TwilioOptions";

/** The first client that can be made is kept, because each one of the SDK opens connections of its own. `null` as long as there is none, mostly because there is no token. The error is left out, because it can hold the token. */
export const keepClient = (create: TwilioOptions["client"]) => {
  let kept: TwilioClient | null = null;

  return () => {
    try {
      kept = kept ?? create();
    } catch {
      return null;
    }

    return kept;
  };
};
