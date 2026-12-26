import { listAnswers } from "src/races/choices/listAnswers";
import { listWebhooks } from "src/races/choices/listWebhooks";
import { weigh } from "src/races/choices/weigh";
import type { Snapshot } from "src/races/types/Snapshot";
import type { Weighed } from "src/races/types/Weighed";

/** What becomes of the requests at the providers. */
export const listProviders = ({ requests }: Snapshot): Weighed[] =>
  requests.flatMap((request) => {
    const { number, key, answer } = request;
    const same = requests.filter((one) => one.key === key);
    const isTaken = same.some((one) => one.isTaken);
    const answers = listAnswers(request, { isTaken });

    if (isTaken) {
      return [...answers, ...listWebhooks(request)];
    }

    // Whoever said no to a key does not take it later.
    if (answer === "busy" || same.some((one) => one.answer === "refused")) {
      return answers;
    }

    return [...answers, ...weigh(10, [{ type: "take", request: number }])];
  });
