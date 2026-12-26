import { weigh } from "src/races/choices/weigh";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Weighed } from "src/races/types/Weighed";

/** What the provider can say to a request that still waits. An honest one does not say no to what it has. */
export const listAnswers = (
  { number, answer, batch }: ProviderRequest,
  { isTaken }: { isTaken: boolean },
): Weighed[] => {
  if (answer !== "open") {
    return [];
  }

  const honest = [
    ...weigh(30, [{ type: "answer", request: number, answer: "yes" }]),
    ...weigh(10, [{ type: "answer", request: number, answer: "lost" }]),
    ...(batch === null
      ? []
      : weigh(10, [{ type: "answer", request: number, answer: "silent" }])),
  ];

  if (isTaken) {
    return honest;
  }

  return [
    ...honest,
    ...weigh(10, [{ type: "answer", request: number, answer: "busy" }]),
    ...weigh(5, [
      { type: "answer", request: number, answer: "refused" },
      { type: "answer", request: number, answer: "unwanted" },
    ]),
  ];
};
