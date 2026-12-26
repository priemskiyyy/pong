import { lockPerson } from "src/engine/people/lockPerson";
import { tellDead } from "src/engine/people/tellDead";
import { writeComplaint } from "src/engine/people/writeComplaint";
import type { Answered } from "src/types/internal/Answered";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** What an answer says about the person, and not about this message. If the process ends before this, the next message hears the same. */
export const learnAbout = async (
  engine: Engine,
  delivery: StoredDelivery,
  { dead, isUnwanted }: Omit<Answered, "result">,
) => {
  await tellDead(engine, delivery, dead);

  if (!isUnwanted) {
    return;
  }

  await engine.store.transaction(async (transaction) => {
    await lockPerson(transaction, delivery.person);

    const known = await transaction.messages.read(
      delivery.messages.map(({ id }) => id),
    );

    // Somebody forgot them while the provider was asked.
    if (known.length > 0) {
      await writeComplaint(engine.app, transaction, delivery);
    }
  });
};
