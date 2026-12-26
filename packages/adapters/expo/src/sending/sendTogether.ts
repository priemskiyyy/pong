import { assertUnreachable } from "src/assertUnreachable";
import { judgeFailure } from "src/sending/judgeFailure";
import { readTicket } from "src/sending/readTicket";
import { REFUSED } from "src/sending/REFUSED";
import { requestTickets } from "src/sending/requestTickets";
import { splitRefused } from "src/sending/splitRefused";
import { toError } from "src/toError";
import type { ExpoClient } from "src/types/internal/ExpoClient";
import type { OnePush } from "src/types/internal/OnePush";
import type { PushAnswer } from "src/types/internal/PushAnswer";

/** The answer for each push, or an error if nobody knows whether Expo took it. */
export const sendTogether = async (
  client: ExpoClient,
  pushes: OnePush[],
): Promise<Map<OnePush, PushAnswer | Error>> => {
  const { tickets, failure } = await requestTickets(client, pushes);

  if (failure === null) {
    return new Map(
      pushes.map((push, index) => [push, readTicket(tickets[index])]),
    );
  }

  const answerAll = (answer: PushAnswer | Error) =>
    new Map(pushes.map((push) => [push, answer]));

  const judgement = judgeFailure(failure);

  if (judgement === "unknown") {
    return answerAll(toError(failure));
  }

  if (judgement === "too fast") {
    return answerAll({ status: "busy" });
  }

  if (judgement === "busy") {
    return answerAll({ status: "busy", because: toError(failure) });
  }

  if (judgement === "refused" && pushes.length === 1) {
    return answerAll(REFUSED);
  }

  if (judgement === "refused") {
    // Expo took none of them, so nobody gets it twice.
    const answers = await Promise.all(
      splitRefused(failure, pushes).map((group) => sendTogether(client, group)),
    );

    return new Map(answers.flatMap((some) => [...some]));
  }

  return assertUnreachable(judgement);
};
