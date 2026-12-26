import { countLives } from "src/races/laws/countLives";
import { listSameKey } from "src/races/laws/listSameKey";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Snapshot } from "src/races/types/Snapshot";

/** Did it come back? The provider can say so about any request with this key. */
const isBack = (snapshot: Snapshot, last: ProviderRequest) =>
  last.answer === "busy" ||
  last.answer === "refused" ||
  listSameKey(snapshot, last).some(({ told }) =>
    told.some(({ status }) => status === "address-gone"),
  );

/** An SMS is for whom the first channel did not reach. */
export const findNeedless = (snapshot: Snapshot) =>
  snapshot.requests.flatMap(({ number, channel, ids }) =>
    ids.flatMap((id) => {
      if (channel !== "sms" || countLives(snapshot, id) > 1) {
        return [];
      }

      const first = id.startsWith("a") ? "push" : "email";

      const last = snapshot.requests
        .slice(0, number)
        .filter((one) => one.channel === first && one.ids.includes(id))
        .at(-1);

      if (last === undefined || isBack(snapshot, last)) {
        return [];
      }

      return [
        `request ${number} is an SMS, and the ${first} was "${last.answer}"`,
      ];
    }),
  );
