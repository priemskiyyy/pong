import type { Call } from "src/effect/types/internal/Call";
import type { PongStore } from "src/effect/utils/PongStore";
import { createPerson } from "src/engine/person/createPerson";
import type { Values } from "src/types/internal/Values";

/** `Notify.person({ user: bob })` */
export const createEffectPerson = (call: Call<PongStore>) => (who: object) => {
  const ask = <Value>(
    use: (
      person: ReturnType<ReturnType<typeof createPerson>>,
    ) => Promise<Value>,
  ) => call(async (engine) => use(createPerson(engine)(who)));

  return {
    settings: () => ask((person) => person.settings()),
    inbox: (options?: { before?: { id: string }; max?: number }) =>
      ask((person) => person.inbox(options)),
    seen: (which: "all" | { id: string }) =>
      ask((person) => person.seen(which)),
    prefer: (channels: Values) => ask((person) => person.prefer(channels)),
    forget: () => ask((person) => person.forget()),
  };
};
