import type { Change } from "src/examples/types/Change";
import type { Path } from "src/examples/types/Path";
import { listPlaces } from "src/examples/variants/listPlaces";
import { replaceAt } from "src/examples/variants/replaceAt";
import { findMisfit } from "src/lock/findMisfit";
import type { Json } from "src/types/internal/Json";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/** A schema that takes all of these does not look at the value, so it says nothing about what an app may send. */
const NONSENSE: Json[] = [{ "": [] }, [[""]], -7.25];

/** What an app may send as well, although this example does not show it: a field is missing, or it is null. */
export const changeExample = async (
  notification: NotificationImplementation,
  example: LockedExample,
): Promise<Change[]> => {
  const { data, secrets } = example;
  const changes: Change[] = [];

  const put = (path: Path, value: Json | undefined): LockedExample => ({
    data: replaceAt(data, path, value),
    secrets,
  });

  const isTaken = async (one: LockedExample) =>
    (await findMisfit(notification, one)) === null;

  const isLookedAt = async (path: Path) => {
    for (const value of NONSENSE) {
      if (!(await isTaken(put(path, value)))) {
        return true;
      }
    }

    return false;
  };

  for (const { path, value } of listPlaces(data)) {
    if (!(await isLookedAt(path))) {
      continue;
    }

    const place = path.join(".");
    const missing = put(path, undefined);
    const empty = put(path, null);

    if (await isTaken(missing)) {
      changes.push({ label: `without ${place}`, example: missing });
    }

    if (value !== null && (await isTaken(empty))) {
      changes.push({ label: `with null in ${place}`, example: empty });
    }
  }

  for (const name of secrets) {
    const missing = { data, secrets: secrets.filter((one) => one !== name) };

    if (await isTaken(missing)) {
      changes.push({ label: `without ${name}`, example: missing });
    }
  }

  return changes;
};
