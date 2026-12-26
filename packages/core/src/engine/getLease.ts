import type { Environment } from "src/types/internal/Environment";

const STEPS = {
  // The person, the message, the words, and once more for safety.
  prepareOne: 4,
  // The person, the messages together and each alone, the words together, each alone and without those that have none, and once more for safety.
  prepareGroup: 7,
  // Opening the request, the provider, and once more for safety.
  send: 3,
};

/** How long nobody else may take it: long enough for every step that may take all the patience. It counts from the moment of the decision, so that a worker that sleeps after it notices that it is too late. */
export const getLease = (
  { ids, patience }: Pick<Environment, "ids" | "patience">,
  { now, work }: { now: number; work: keyof typeof STEPS },
) => ({
  id: ids.create(),
  until: now + STEPS[work] * patience,
});
