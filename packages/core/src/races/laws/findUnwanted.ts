import type { Snapshot } from "src/races/types/Snapshot";

/** Law 20: once a push is switched off, no new one leaves until it is on again. Whoever is forgotten has no switches any more. */
export const findUnwanted = ({ jobs, requests }: Snapshot) => {
  const choices = jobs.flatMap((job) => {
    if (job.action.type === "forget") {
      return [{ ...job, isOn: true }];
    }

    if (job.action.type !== "prefer") {
      return [];
    }

    return [{ ...job, isOn: job.action.isOn }];
  });

  return choices.flatMap(({ isOn, state, after, round }) => {
    if (
      isOn ||
      state !== "done" ||
      after === null ||
      choices.some((other) => other.isOn && other.round >= round)
    ) {
      return [];
    }

    return requests.slice(after).flatMap(({ number, channel }) => {
      if (channel !== "push") {
        return [];
      }

      return [`request ${number} is a push after "off"`];
    });
  });
};
