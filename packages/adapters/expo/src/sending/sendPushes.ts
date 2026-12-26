import { isExpoToken } from "src/sending/isExpoToken";
import { REFUSED } from "src/sending/REFUSED";
import { sendTogether } from "src/sending/sendTogether";
import type { ExpoClient } from "src/types/internal/ExpoClient";
import type { OnePush } from "src/types/internal/OnePush";
import type { PushAnswer } from "src/types/internal/PushAnswer";

/** Up to 100 pushes in one request. What has an answer already, and what is no token of Expo, stays out of it, or it could spoil the request for all the others. */
export const sendPushes = async (
  client: ExpoClient,
  prepared: (OnePush | PushAnswer)[],
): Promise<(PushAnswer | Error)[]> => {
  const known = prepared.flatMap((push) => {
    if ("status" in push || !isExpoToken(push.to)) {
      return [];
    }

    return [push];
  });

  const answers =
    known.length === 0
      ? new Map<OnePush, PushAnswer | Error>()
      : await sendTogether(client, known);

  return prepared.map((push) => {
    if ("status" in push) {
      return push;
    }

    return answers.get(push) ?? REFUSED;
  });
};
