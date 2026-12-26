import type { Action } from "src/races/types/Action";
import type { Job } from "src/races/types/Job";

type Running = { job: Job; end: Promise<void> };

/** What the servers do right now, and what they did. */
export class Jobs {
  #all: Running[] = [];

  round = 0;

  /** Everything is quiet, and something new begins. */
  startRound = (requests: number) => {
    this.round += 1;

    for (const { job } of this.#all) {
      if (job.state !== "running" && job.after === null) {
        job.after = requests;
      }
    }
  };

  start = (
    action: Action,
    work: () => Promise<string | null>,
    transaction: number | null = null,
  ): Running => {
    const job: Job = {
      round: this.round,
      end: null,
      action,
      state: "running",
      answer: null,
      transaction,
      after: null,
    };

    const run = async () => {
      try {
        job.answer = await work();
        job.state = job.state === "running" ? "done" : job.state;
      } catch (error) {
        job.answer = `${error}`;
        job.state = job.state === "running" ? "threw" : job.state;
      }

      job.end = this.round;
    };

    const running = { job, end: run() };

    this.#all.push(running);

    return running;
  };

  list = () => this.#all.map(({ job }) => job);

  /** Also those of a dead server: its transaction has to be rolled back. */
  finish = async () => {
    await Promise.all(this.#all.map(({ end }) => end));
  };
}
