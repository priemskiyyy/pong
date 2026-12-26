import type { Hint } from "src/types/Hint";
import type { Definition } from "src/types/internal/Definition";
import type { MissingChannel } from "src/types/internal/MissingChannel";
import type { MissingPeople } from "src/types/internal/MissingPeople";
import type { MissingPlugin } from "src/types/internal/MissingPlugin";
import type { Undecided } from "src/types/internal/Undecided";
import type { Notification } from "src/types/Notification";

type Missing<Described extends Definition, Channels, Recipients, Unlocked> =
  | Undecided<Described>
  | MissingPlugin<Described, Unlocked>
  | MissingChannel<Described, Channels>
  | MissingPeople<Described, Recipients>;

/** One hint for each sentence. In one hint, TypeScript would print the name of their union. */
type Hints<Sentences> = Sentences extends string ? Hint<Sentences> : never;

/** A notification fits if this Pong has its channels, its people and its plugins. So a package can bring some along. */
export type Fits<Features, Channels, Recipients, Unlocked> = {
  [Feature in keyof Features]: Features[Feature] extends Notification
    ? Hint<`Put it into a feature: { chat: { ${Feature & string} } }`>
    : {
        [
          Name in keyof Features[Feature]
        ]: Features[Feature][Name] extends Notification<infer Described>
          ? [Missing<Described, Channels, Recipients, Unlocked>] extends [never]
            ? unknown
            : Hints<Missing<Described, Channels, Recipients, Unlocked>>
          : unknown;
      };
};
