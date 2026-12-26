import { getRecipient } from "src/engine/people/getRecipient";
import { listAddresses } from "src/engine/people/listAddresses";
import { loadPeople } from "src/engine/people/loadPeople";
import { reportThrow } from "src/engine/reportThrow";
import { hashAddress } from "src/engine/values/hashAddress";
import { readPersonKey } from "src/engine/values/readPersonKey";
import { withPatience } from "src/engine/values/withPatience";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

type Listener = (dead: {
  to: object;
  channel: string;
  address: unknown;
}) => unknown;

const isListener = (value: unknown): value is Listener =>
  typeof value === "function";

/** Tells the app which addresses of a person are dead, if it wants to know. One that it has deleted already is no news. If this fails, or never happens because the process ends here, the next message to the same address tells it again. */
export const tellDead = async (
  engine: Engine,
  delivery: StoredDelivery,
  dead: string[],
) => {
  const { app, environment } = engine;
  const { channel } = delivery;

  if (dead.length === 0) {
    return;
  }

  const attempt = async <Value>(run: () => Value | Promise<Value>) => {
    try {
      return await withPatience(environment.patience, run);
    } catch (error) {
      reportThrow(engine, delivery, error);

      return null;
    }
  };

  const { who } = readPersonKey(delivery.person);

  const people = await attempt(() => loadPeople(app, who, [delivery.person]));
  const person = people?.get(delivery.person);
  const gone = person?.gone;

  if (person === undefined || !isListener(gone)) {
    return;
  }

  for (const address of listAddresses(person.addresses[channel])) {
    if (dead.includes(await hashAddress(address))) {
      // As a method, because the app can have written it as one.
      await attempt(() =>
        app.settle(
          gone.call(person, {
            to: getRecipient(who, person),
            channel,
            address,
          }),
        ),
      );
    }
  }
};
