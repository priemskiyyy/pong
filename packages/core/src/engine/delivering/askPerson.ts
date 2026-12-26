import { askPlugins } from "src/engine/delivering/askPlugins";
import { getLine } from "src/engine/delivering/getLine";
import { getNotification } from "src/engine/getNotification";
import { getPreference } from "src/engine/people/getPreference";
import { getRecipient } from "src/engine/people/getRecipient";
import { listAddresses } from "src/engine/people/listAddresses";
import { loadPeople } from "src/engine/people/loadPeople";
import { readMemory } from "src/engine/readMemory";
import { refuse } from "src/engine/setup/refuse";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import type { Asked } from "src/types/internal/Asked";
import type { Choice } from "src/types/internal/Choice";
import type { Engine } from "src/types/internal/Engine";
import type { Told } from "src/types/internal/Told";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Does this person get anything on this channel now, and where? */
export const askPerson = async (
  engine: Engine,
  delivery: StoredDelivery,
  { name, choices, now }: { name: string; choices: Choice[]; now: number },
): Promise<Asked> => {
  const { app, store } = engine;
  const { channel } = delivery;
  const { kind, who } = getNotification(app, name);
  const people = await loadPeople(app, who, [delivery.person]);
  const person = people.get(delivery.person);

  if (person === undefined) {
    return { status: "end", outcome: { status: "dropped", by: "gone" } };
  }

  if (app.only !== null && !app.only.includes(delivery.person)) {
    return {
      status: "end",
      outcome: { status: "skipped", reason: "not-live" },
    };
  }

  const counts: Told["counts"] = [];
  const preference = getPreference(app, choices, { name, channel });

  const count = async (within: string) => {
    const duration = toMilliseconds(within);

    // It would count too few, and nobody would ever notice.
    if (duration > readMemory(store).messages) {
      refuse(`A plugin counts longer than the history of the store: ${within}`);
    }

    const after = now - duration;

    const found = await store.transaction((transaction) =>
      transaction.deliveries.count({ person: delivery.person, channel, after }),
    );

    counts.push({ after, count: found });

    return found;
  };

  const verdict = await askPlugins(app, {
    now,
    notification: { name, kind },
    channel: {
      name: channel,
      silent: app.channels.get(channel)?.isSilent ?? false,
    },
    to: getRecipient(who, person),
    sent: { count },
    preference,
  });

  if (verdict.status !== "go") {
    return verdict;
  }

  // With `preferences()`, that one has dropped it by now. Without it, only a complaint can have said no.
  if (preference === false && kind !== "urgent") {
    return {
      status: "end",
      outcome: { status: "failed", reason: "unwanted" },
    };
  }

  const addresses = listAddresses(person.addresses[channel]);

  if (addresses.length === 0) {
    return {
      status: "end",
      outcome: { status: "skipped", reason: "no-address" },
    };
  }

  return {
    status: "go",
    person,
    addresses,
    line: await getLine(app, channel, addresses),
    told: { preference, counts },
  };
};
