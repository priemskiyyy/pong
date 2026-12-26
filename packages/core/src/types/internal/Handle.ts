import type { Explained } from "src/types/Explained";
import type { Addressee } from "src/types/internal/Addressee";
import type { Definition } from "src/types/internal/Definition";
import type { Flat } from "src/types/internal/Flat";
import type { IdOf } from "src/types/internal/IdOf";
import type { SentData } from "src/types/internal/SentData";
import type { SomeOf } from "src/types/internal/SomeOf";
import type { StoredData } from "src/types/internal/StoredData";
import type { Switches } from "src/types/internal/Switches";
import type { Planned } from "src/types/Planned";
import type { Queued } from "src/types/Queued";
import type { SendOptions } from "src/types/SendOptions";

/** `notify.chat.newMessage`: a function that sends, with everything else as its fields. */
export type Handle<
  Described extends Definition,
  Transaction,
  PluginName extends string,
  Unlocked,
> = {
  /** Writes it down in your transaction and returns. Rolled back means never sent. */
  <const To extends IdOf<Described["read"]> | IdOf<Described["read"]>[]>(
    message: { to: To } & SentData<Described["data"]>,
    options: SendOptions<Transaction, Described["channels"]>,
  ): Promise<To extends unknown[] ? Queued[] : Queued>;
  /** They saw it: what still waits for this person is dropped. */
  seen: (
    which: Flat<Addressee<Described> & SomeOf<StoredData<Described["data"]>>>,
  ) => Promise<void>;
  /** What still waits is dropped. Without `to`: for everybody. The same data can be sent again afterwards. */
  cancel: (
    which:
      | Flat<Addressee<Described> & SomeOf<StoredData<Described["data"]>>>
      | Flat<{ to?: never } & SomeOf<StoredData<Described["data"]>>>,
  ) => Promise<void>;
  /** Why did it arrive, or not? With only `to`: everything of this notification that they got. */
  explain: (
    which: Flat<Addressee<Described> & Partial<StoredData<Described["data"]>>>,
  ) => Promise<Explained<Described["channels"], PluginName>[]>;
  /** The same call to one person, but nothing is sent or written down. Knows what this person got and chose, and not how busy a channel is with others. */
  plan: (
    message: { to: IdOf<Described["read"]> } & SentData<Described["data"]>,
    options?: Omit<SendOptions<Transaction, Described["channels"]>, "tx">,
  ) => Promise<Planned<Described["channels"], PluginName>>;
} & Switches<Described, Unlocked>;
