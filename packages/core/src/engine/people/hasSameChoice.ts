import { getToday } from "src/engine/getToday";
import { getPreference } from "src/engine/people/getPreference";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Told } from "src/types/internal/Told";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Does this person still want what the plugins were told they want? */
export const hasSameChoice = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  { person, channel, notification }: StoredDelivery,
  preference: Told["preference"],
) => {
  const choices = await transaction.preferences.read(person);
  const name = getToday(app, notification.name);

  return getPreference(app, choices, { name, channel }) === preference;
};
