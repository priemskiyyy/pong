import type { Addressee } from "src/types/internal/Addressee";
import type { Definition } from "src/types/internal/Definition";
import type { Flat } from "src/types/internal/Flat";

export type Prefer<Described extends Definition> = {
  /** Switches channels of this notification on or off. For `news`, on is how somebody says yes. */
  prefer: (
    preference: Flat<
      Addressee<Described> & {
        channels: { [Name in Described["channels"]]?: boolean };
      }
    >,
  ) => Promise<void>;
};
