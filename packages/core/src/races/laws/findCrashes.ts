import type { Job } from "src/races/types/Job";
import type { Snapshot } from "src/races/types/Snapshot";

/** Two sends in one transaction can come in an order that crosses somebody else's. That is a deadlock of the app, and its own to try again. One send never causes one. */
const isOfTheApp = ({ transaction }: Job, jobs: Job[]) => {
  if (transaction === null) {
    return false;
  }

  const sends = jobs.filter(
    (job) => job.transaction === transaction && job.action.type === "send",
  );

  return sends.length > 1;
};

/** Whatever happens at the same time, nobody who calls Pong gets an error. */
export const findCrashes = ({ jobs }: Snapshot) =>
  jobs.flatMap((job) => {
    const { action, state, answer } = job;

    if (state !== "threw" || isOfTheApp(job, jobs)) {
      return [];
    }

    return [`"${action.type}" threw ${answer}`];
  });
