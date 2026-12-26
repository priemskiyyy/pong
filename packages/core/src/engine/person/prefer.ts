import { compareTexts } from "src/engine/compareTexts";
import { lockPerson } from "src/engine/people/lockPerson";
import { writePreference } from "src/engine/people/writePreference";
import type { Choice } from "src/types/internal/Choice";
import type { Engine } from "src/types/internal/Engine";

/** Writes down what somebody switched on or off, all of it or nothing. The name `"*"` is the big switch. */
export const prefer = async (
  { store }: Engine,
  person: string,
  choices: Choice[],
) => {
  // Always in the same order, so that two of them never wait for each other.
  const sorted = [...choices].sort((one, other) =>
    compareTexts(one.channel, other.channel),
  );

  await store.transaction(async (transaction) => {
    await lockPerson(transaction, person);

    for (const choice of sorted) {
      await writePreference(transaction, { ...choice, person });
    }
  });
};
