import type { Entity } from "src/types/Entity";
import type { Hint } from "src/types/Hint";
import type { Definition } from "src/types/internal/Definition";
import type { LoadedValue } from "src/types/internal/LoadedValue";
import type { SentData } from "src/types/internal/SentData";
import type { Notification } from "src/types/Notification";

type EntitiesOf<Data> = {
  [Name in keyof Data as Data[Name] extends Entity ? Name : never]: LoadedValue<
    Data[Name]
  >;
};

/** What was sent, and what its entities would have loaded. Without entities, there is nothing to load. */
type Example<Described extends Definition> = {
  data: SentData<Described["data"]>;
} & (keyof EntitiesOf<Described["data"]> extends never
  ? { loaded?: Hint<"This notification has no entities, so nothing is loaded"> }
  : { loaded: EntitiesOf<Described["data"]> });

/**
 * At least one example for each notification, so that a new one without an example does not compile. `data` is what you would send, and `loaded` is what your entities would find. Nothing is read from your database.
 *
 * @example
 * ```ts
 * export const examples = {
 *   chat: { newMessage: [{ data: { message, room }, loaded: { message, room } }] },
 * } satisfies ExamplesOf<typeof served>;
 * ```
 */
export type ExamplesOf<App> = App extends {
  "~pong": { types?: { features: infer Features } | undefined };
}
  ? {
      [Feature in keyof Features]: {
        [
          Name in keyof Features[Feature]
        ]: Features[Feature][Name] extends Notification<infer Described>
          ? [Example<Described>, ...Example<Described>[]]
          : never;
      };
    }
  : never;
