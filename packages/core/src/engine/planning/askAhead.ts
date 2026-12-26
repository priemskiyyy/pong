import { askPatiently } from "src/engine/delivering/askPatiently";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** A message can join others that wait already. The store does not know who holds it, so the plugins are asked once more. Their answer changes nothing: it goes when it goes. */
export const askAhead = async (
  engine: Engine,
  message: string,
  deliveries: StoredDelivery[],
) => {
  const { store, environment } = engine;
  const now = environment.now();

  for (const delivery of deliveries) {
    const { person, lifecycle, messages, start, due } = delivery;
    const hasJoined = messages[0]?.id !== message;

    if (
      !hasJoined ||
      lifecycle.state !== "pending" ||
      start > now ||
      due <= now
    ) {
      continue;
    }

    const choices = await store.transaction(({ preferences }) =>
      preferences.read(person),
    );

    await askPatiently(engine, delivery, { choices, now });
  }
};
