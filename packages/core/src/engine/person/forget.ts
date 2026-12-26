import { dropAnswers } from "src/engine/batching/dropAnswers";
import { compareTexts } from "src/engine/compareTexts";
import { lockPerson } from "src/engine/people/lockPerson";
import type { Engine } from "src/types/internal/Engine";

/** Deletes everything about somebody. Whatever their messages travelled with stays, and says nothing about them any more. */
export const forget = async ({ store }: Engine, person: string) =>
  store.transaction(async (transaction) => {
    await lockPerson(transaction, person);

    const found = await transaction.forget(person);
    const batches = new Set(found.map(({ batch }) => batch));

    for (const id of [...batches].sort(compareTexts)) {
      await dropAnswers(
        transaction,
        id,
        found.map(({ delivery }) => delivery),
      );
    }
  });
