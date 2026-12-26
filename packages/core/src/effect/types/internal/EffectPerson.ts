import type { Effect } from "effect";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { PongStore } from "src/effect/utils/PongStore";

type Promised = (...args: never[]) => Promise<unknown>;

/** Everything about one person, as in the core, and every answer is an Effect. */
export type EffectPerson<Person, PluginServices> = Person extends unknown
  ? {
      [Name in keyof Person]: Person[Name] extends Promised
        ? (
            ...args: Parameters<Person[Name]>
          ) => Effect.Effect<
            Awaited<ReturnType<Person[Name]>>,
            PongFailure,
            PongStore | PluginServices
          >
        : never;
    }
  : never;
