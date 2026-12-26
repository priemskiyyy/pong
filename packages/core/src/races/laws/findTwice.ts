import { countLives } from "src/races/laws/countLives";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Snapshot } from "src/races/types/Snapshot";

/** What says nothing about one of a batch, while the others have their answer. */
const OPEN = ["busy", "silent"];

/** Only a whole batch can come again, so a no for one of them ends nothing while another one is open. */
const isOpenForOthers = (requests: ProviderRequest[], batch: string | null) =>
  batch !== null &&
  requests.some((one) => one.batch?.key === batch && OPEN.includes(one.answer));

/** The email provider remembers a key, so the very same request may come again. After a no, it only does if nobody listened any more, or for others. */
const isSameAgain = (
  requests: ProviderRequest[],
  first: ProviderRequest,
  second: ProviderRequest,
) =>
  first.channel === "email" &&
  (first.answer !== "refused" ||
    first.heard !== "in time" ||
    isOpenForOthers(requests, first.batch?.key ?? null)) &&
  first.key === second.key &&
  first.ids.join() === second.ids.join() &&
  first.expires === second.expires;

/** Laws 8 and 9: after a yes, a no or a doubt, nobody is asked again. Only one who remembers keys is, and then with exactly the same. */
export const findTwice = (snapshot: Snapshot) =>
  snapshot.requests.flatMap((first) =>
    snapshot.requests.slice(first.number).flatMap((second) => {
      const isAboutTheSame = first.ids.some(
        (id) => second.ids.includes(id) && countLives(snapshot, id) === 1,
      );

      if (
        second.channel !== first.channel ||
        !isAboutTheSame ||
        first.answer === "busy" ||
        isSameAgain(snapshot.requests, first, second)
      ) {
        return [];
      }

      return [
        `request ${second.number} after request ${first.number}, which was "${first.answer}"`,
      ];
    }),
  );
